import { useQuery } from '@tanstack/react-query';
import { Eye, Plus, Search, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { DoctorFormModal } from '@/components/doctors/DoctorFormModal';
import { SpecializationsModal } from '@/components/doctors/SpecializationsModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { doctorsService } from '@/services/doctors.service';

export function DoctorsDirectoryPage() {
  const { user } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [specializationId, setSpecializationId] = useState('');
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSpecsOpen, setIsSpecsOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
  });

  const specsQuery = useQuery({
    queryKey: ['specializations'],
    queryFn: () => doctorsService.listSpecializations(false),
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors', { appliedSearch, branchId, specializationId, page }],
    queryFn: () =>
      doctorsService.list({
        ...(appliedSearch ? { search: appliedSearch } : {}),
        ...(branchId ? { branchId } : {}),
        ...(specializationId ? { specializationId } : {}),
        page,
        limit: 10,
      }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctors &amp; Schedules</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse physicians, specializations, multi-branch assignments, and slot availability.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              leftIcon={<Settings2 className="h-4 w-4" />}
              onClick={() => setIsSpecsOpen(true)}
            >
              Specializations
            </Button>
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setIsCreateOpen(true)}
            >
              Add doctor
            </Button>
          </div>
        )}
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {banner}
        </div>
      )}

      <Card>
        <CardHeader
          title="Physician Directory"
          description="Filter by name, license, branch, or specialization."
        />
        <CardContent className="space-y-4">
          <form onSubmit={handleSearch} className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Search doctors"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search doctor name, qualification, or license..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by branch"
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="">All branches</option>
                {(branchesQuery.data ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by specialization"
                value={specializationId}
                onChange={(e) => {
                  setSpecializationId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="">All specializations</option>
                {(specsQuery.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <Button type="submit" className="w-full">
                Search
              </Button>
            </div>
          </form>

          {doctorsQuery.isLoading && <LoadingState message="Loading doctors..." />}

          {doctorsQuery.isError && (
            <ErrorState
              title="Failed to load doctors"
              message={getApiErrorMessage(doctorsQuery.error)}
              onRetry={() => void doctorsQuery.refetch()}
            />
          )}

          {!doctorsQuery.isLoading &&
            !doctorsQuery.isError &&
            (doctorsQuery.data?.data.length ?? 0) === 0 && (
              <EmptyState
                title="No doctors found"
                description="Try clearing your filters or adding a new doctor profile."
              />
            )}

          {!doctorsQuery.isLoading &&
            !doctorsQuery.isError &&
            (doctorsQuery.data?.data.length ?? 0) > 0 && (
              <div className="space-y-4">
                <DataTable
                  rowKey={(row) => row.id}
                  data={doctorsQuery.data?.data ?? []}
                  columns={[
                    {
                      key: 'doctor',
                      header: 'Physician',
                      render: (row) => (
                        <div>
                          <p className="font-medium text-slate-900">
                            Dr. {row.user.firstName} {row.user.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.qualification} • {row.licenseNumber}
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: 'specializations',
                      header: 'Specializations',
                      render: (row) => (
                        <div className="flex flex-wrap gap-1">
                          {row.specializations.map((s) => (
                            <Badge key={s.id} tone={s.isPrimary ? 'teal' : 'neutral'}>
                              {s.specialization.name}
                            </Badge>
                          ))}
                        </div>
                      ),
                    },
                    {
                      key: 'branches',
                      header: 'Branches',
                      render: (row) =>
                        row.branches.map((b) => b.branch.code).join(', ') || 'Unassigned',
                    },
                    {
                      key: 'fee',
                      header: 'Base Fee',
                      render: (row) => `$${row.consultationFee}`,
                    },
                    {
                      key: 'actions',
                      header: 'Actions',
                      render: (row) => (
                        <Link
                          to={row.id}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Manage
                        </Link>
                      ),
                    },
                  ]}
                />

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Page {doctorsQuery.data?.meta?.page ?? 1} of{' '}
                    {Math.max(1, doctorsQuery.data?.meta?.totalPages ?? 1)} (
                    {doctorsQuery.data?.meta?.total ?? 0} total)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= (doctorsQuery.data?.meta?.totalPages ?? 1)}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            )}
        </CardContent>
      </Card>

      {isAdmin && (
        <>
          <DoctorFormModal
            open={isCreateOpen}
            onClose={() => setIsCreateOpen(false)}
            onSuccess={(doc) =>
              setBanner(`Created doctor profile for Dr. ${doc.user.firstName} ${doc.user.lastName}.`)
            }
          />
          <SpecializationsModal open={isSpecsOpen} onClose={() => setIsSpecsOpen(false)} />
        </>
      )}
    </div>
  );
}

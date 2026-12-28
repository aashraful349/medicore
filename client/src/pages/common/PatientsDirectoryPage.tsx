import { useQuery } from '@tanstack/react-query';
import { ArrowUpDown, Eye, Search, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { PatientFormModal } from '@/components/patients/PatientFormModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { patientsService } from '@/services/patients.service';
import { BLOOD_GROUP_LABELS, type PatientRecord } from '@/types/patient.types';

export function PatientsDirectoryPage() {
  const { user, selectedBranchId } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [searchField, setSearchField] = useState<'all' | 'patientCode' | 'phone' | 'email'>('all');
  const [branchFilter, setBranchFilter] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const canRegister = user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
  });

  const queryParams = useMemo(() => {
    const trimmed = appliedSearch.trim();
    return {
      ...(trimmed && searchField === 'all' ? { search: trimmed } : {}),
      ...(trimmed && searchField === 'patientCode' ? { patientCode: trimmed } : {}),
      ...(trimmed && searchField === 'phone' ? { phone: trimmed } : {}),
      ...(trimmed && searchField === 'email' ? { email: trimmed } : {}),
      ...(branchFilter ? { branchId: branchFilter } : {}),
      page,
      limit: 10,
    };
  }, [appliedSearch, searchField, branchFilter, page]);

  const patientsQuery = useQuery({
    queryKey: ['patients', queryParams],
    queryFn: () => patientsService.search(queryParams),
  });

  const sortedPatients = useMemo(() => {
    const items = [...(patientsQuery.data?.data ?? [])];
    if (sortOrder === 'desc') {
      items.sort((a, b) =>
        `${b.lastName} ${b.firstName}`.localeCompare(`${a.lastName} ${a.firstName}`),
      );
    }
    return items;
  }, [patientsQuery.data, sortOrder]);

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setAppliedSearch(searchInput);
    setPage(1);
  };

  const handleCreated = (patient: PatientRecord) => {
    setBannerMessage(
      `Registered patient ${patient.firstName} ${patient.lastName} (${patient.patientCode}).`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Directory</h1>
          <p className="mt-1 text-sm text-slate-500">
            Centralized patient profiles shared across all MediCore branches.
          </p>
        </div>

        {canRegister && (
          <Button
            leftIcon={<UserPlus className="h-4 w-4" />}
            onClick={() => setIsRegisterOpen(true)}
          >
            Register patient
          </Button>
        )}
      </div>

      {bannerMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {bannerMessage}
        </div>
      )}

      <Card>
        <CardHeader
          title="Search & Filter Patients"
          description="Search by patient name, phone, email, or unique patient ID."
        />
        <CardContent className="space-y-4">
          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 gap-3 md:grid-cols-12"
          >
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Search patients"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, phone, email, or MC-P-..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Search field"
                value={searchField}
                onChange={(e) => {
                  setSearchField(e.target.value as typeof searchField);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="all">All fields</option>
                <option value="patientCode">Patient ID</option>
                <option value="phone">Phone</option>
                <option value="email">Email</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by registered branch"
                value={branchFilter}
                onChange={(e) => {
                  setBranchFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="">All branches (centralized)</option>
                {selectedBranchId && (
                  <option value={selectedBranchId}>Current active branch</option>
                )}
                {(branchesQuery.data ?? [])
                  .filter((b) => b.id !== selectedBranchId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" className="flex-1">
                Search
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-label="Toggle name sort order"
                onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              >
                <ArrowUpDown className="h-4 w-4" />
              </Button>
            </div>
          </form>

          {patientsQuery.isLoading && <LoadingState message="Searching centralized patients..." />}

          {patientsQuery.isError && (
            <ErrorState
              title="Failed to load patients"
              message={getApiErrorMessage(patientsQuery.error)}
              onRetry={() => void patientsQuery.refetch()}
            />
          )}

          {!patientsQuery.isLoading && !patientsQuery.isError && sortedPatients.length === 0 && (
            <EmptyState
              title="No matching patients found"
              description="Try adjusting your search query or branch filter, or register a new patient."
            />
          )}

          {!patientsQuery.isLoading && !patientsQuery.isError && sortedPatients.length > 0 && (
            <div className="space-y-4">
              <DataTable
                rowKey={(row) => row.id}
                data={sortedPatients}
                columns={[
                  {
                    key: 'patientCode',
                    header: 'Patient ID',
                    render: (row) => (
                      <Badge tone="teal">{row.patientCode}</Badge>
                    ),
                  },
                  {
                    key: 'name',
                    header: 'Patient Name',
                    render: (row) => (
                      <div>
                        <p className="font-medium text-slate-900">
                          {row.firstName} {row.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.gender} • DOB {row.dateOfBirth.slice(0, 10)}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'contact',
                    header: 'Contact',
                    render: (row) => (
                      <div>
                        <p className="text-slate-900">{row.phone}</p>
                        <p className="text-xs text-slate-500">{row.email ?? 'No email'}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'bloodGroup',
                    header: 'Blood Group',
                    render: (row) =>
                      row.bloodGroup ? BLOOD_GROUP_LABELS[row.bloodGroup] : '—',
                  },
                  {
                    key: 'branch',
                    header: 'Home Branch',
                    render: (row) =>
                      row.registeredBranch
                        ? `${row.registeredBranch.code} (${row.registeredBranch.city})`
                        : 'Centralized',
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
                        View
                      </Link>
                    ),
                  },
                ]}
              />

              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {patientsQuery.data?.meta?.page ?? 1} of{' '}
                  {Math.max(1, patientsQuery.data?.meta?.totalPages ?? 1)} (
                  {patientsQuery.data?.meta?.total ?? 0} total patients)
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
                    disabled={page >= (patientsQuery.data?.meta?.totalPages ?? 1)}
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

      {canRegister && (
        <PatientFormModal
          open={isRegisterOpen}
          onClose={() => setIsRegisterOpen(false)}
          onSuccess={handleCreated}
        />
      )}
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { Building2, Eye, MapPin, Pencil, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BranchFormModal } from '@/components/branches/BranchFormModal';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import type { BranchRecord } from '@/types/branch.types';

export function BranchesDirectoryPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [cityInput, setCityInput] = useState('');
  const [appliedCity, setAppliedCity] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchRecord | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const userBranchMap = new Map(
    (user?.branches ?? []).map((b) => [b.branchId, b.isPrimary]),
  );

  const branchesQuery = useQuery({
    queryKey: ['branches', { appliedSearch, appliedCity, includeInactive: isAdmin && includeInactive, page }],
    queryFn: () =>
      branchesService.listPaginated({
        ...(appliedSearch ? { search: appliedSearch } : {}),
        ...(appliedCity ? { city: appliedCity } : {}),
        ...(isAdmin ? { includeInactive } : {}),
        page,
        limit: 10,
      }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setAppliedCity(cityInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setCityInput('');
    setAppliedCity('');
    setIncludeInactive(false);
    setPage(1);
  };

  const branches = branchesQuery.data?.data ?? [];
  const meta = branchesQuery.data?.meta;
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Branch Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage MediCore clinic branches, contact details, timezones, and staff access.
          </p>
        </div>

        {isAdmin && (
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setIsCreateOpen(true)}
          >
            Add branch
          </Button>
        )}
      </div>

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      <Card>
        <CardHeader title="Filter Branches" description="Search by branch name, code, or city." />
        <CardContent>
          <form onSubmit={handleSearch} className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Search branches"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by code or name..."
                className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>

            <div className="relative md:col-span-3">
              <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Filter by city"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="City..."
                className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>

            {isAdmin && (
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2">
                <input
                  type="checkbox"
                  checked={includeInactive}
                  onChange={(e) => {
                    setIncludeInactive(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                Include inactive
              </label>
            )}

            <div className="flex items-center justify-end gap-2 md:col-span-2">
              <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                Reset
              </Button>
              <Button type="submit" size="sm">
                Apply
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {branchesQuery.isLoading ? (
        <LoadingState message="Loading branches..." />
      ) : branchesQuery.isError ? (
        <ErrorState
          title="Unable to load branches"
          message={getApiErrorMessage(branchesQuery.error)}
          onRetry={() => void branchesQuery.refetch()}
        />
      ) : branches.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No branches found"
          description="No branches match your current search or filter criteria."
          action={
            isAdmin ? (
              <Button onClick={() => setIsCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Add branch
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardHeader
            title={`Clinic Branches (${meta?.total ?? branches.length})`}
            description="Select a branch to view details and manage user access."
          />
          <CardContent className="space-y-4">
            <DataTable
              data={branches}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'code',
                  header: 'Branch',
                  render: (row) => {
                    const isAssigned = userBranchMap.has(row.id);
                    const isPrimary = userBranchMap.get(row.id) === true;
                    return (
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">{row.name}</span>
                          <Badge tone="sky">{row.code}</Badge>
                          {isAssigned && (
                            <Badge tone={isPrimary ? 'emerald' : 'neutral'}>
                              {isPrimary ? 'Primary Branch' : 'Assigned'}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{row.addressLine1}</p>
                      </div>
                    );
                  },
                },
                {
                  key: 'location',
                  header: 'Location',
                  render: (row) => (
                    <span className="text-slate-700">
                      {row.city}
                      {row.state ? `, ${row.state}` : ''} · {row.country}
                    </span>
                  ),
                },
                {
                  key: 'contact',
                  header: 'Contact',
                  render: (row) => (
                    <div className="text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{row.phone}</div>
                      {row.email && <div>{row.email}</div>}
                    </div>
                  ),
                },
                {
                  key: 'timezone',
                  header: 'Timezone',
                  render: (row) => <span className="text-xs font-medium text-slate-600">{row.timezone}</span>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <Badge tone={row.isActive ? 'emerald' : 'amber'}>
                      {row.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (row) => (
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/admin/branches/${row.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Link>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingBranch(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      )}
                    </div>
                  ),
                },
              ]}
            />

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span>
                  Page {meta?.page ?? page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <BranchFormModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={(saved) => setBanner(`Branch ${saved.code} (${saved.name}) created successfully.`)}
      />

      <BranchFormModal
        open={Boolean(editingBranch)}
        branch={editingBranch}
        onClose={() => setEditingBranch(null)}
        onSuccess={(saved) => setBanner(`Branch ${saved.code} updated successfully.`)}
      />
    </div>
  );
}

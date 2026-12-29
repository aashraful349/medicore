import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, Globe, Mail, MapPin, Pencil, Phone, UserPlus, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AssignUserBranchModal } from '@/components/branches/AssignUserBranchModal';
import { BranchFormModal } from '@/components/branches/BranchFormModal';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';

export function BranchDetailPage() {
  const { branchId = '' } = useParams<{ branchId: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [revokingUserId, setRevokingUserId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const branchQuery = useQuery({
    queryKey: ['branch', branchId],
    queryFn: () => branchesService.getById(branchId),
    enabled: Boolean(branchId),
  });

  const usersQuery = useQuery({
    queryKey: ['branch-users', branchId],
    queryFn: () => branchesService.listUsers(branchId),
    enabled: Boolean(branchId) && isAdmin,
  });

  const revokeMutation = useMutation({
    mutationFn: (targetUserId: string) => branchesService.revokeUser(branchId, targetUserId),
    onMutate: (targetUserId) => {
      setRevokingUserId(targetUserId);
      setActionError(null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['branch-users', branchId] });
      setBanner('User branch access revoked successfully.');
    },
    onError: (err) => {
      setActionError(getApiErrorMessage(err));
    },
    onSettled: () => {
      setRevokingUserId(null);
    },
  });

  if (branchQuery.isLoading) {
    return <LoadingState message="Loading branch details..." />;
  }

  if (branchQuery.isError || !branchQuery.data) {
    return (
      <ErrorState
        title="Unable to load branch"
        message={getApiErrorMessage(branchQuery.error)}
        onRetry={() => void branchQuery.refetch()}
      />
    );
  }

  const branch = branchQuery.data;
  const openingHoursEntries = branch.openingHours ? Object.entries(branch.openingHours) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to="/admin/branches"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to branches
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{branch.name}</h1>
            <Badge tone="sky">{branch.code}</Badge>
            <Badge tone={branch.isActive ? 'emerald' : 'amber'}>
              {branch.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => setIsEditOpen(true)}
            >
              Edit branch
            </Button>
            <Button
              leftIcon={<UserPlus className="h-4 w-4" />}
              disabled={!branch.isActive}
              onClick={() => setIsAssignOpen(true)}
            >
              Assign user
            </Button>
          </div>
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

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Branch Information" description="Address, contact channels, and regional settings." />
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              <div className="text-sm">
                <p className="font-semibold text-slate-800">Address</p>
                <p className="mt-0.5 text-slate-600">{branch.addressLine1}</p>
                {branch.addressLine2 && <p className="text-slate-600">{branch.addressLine2}</p>}
                <p className="text-slate-600">
                  {branch.city}
                  {branch.state ? `, ${branch.state}` : ''}
                  {branch.postalCode ? ` ${branch.postalCode}` : ''}
                </p>
                <p className="text-slate-500">{branch.country}</p>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 text-sm">
              <div className="flex items-center gap-2.5 text-slate-700">
                <Phone className="h-4 w-4 text-teal-600" />
                <span>{branch.phone}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-700">
                <Mail className="h-4 w-4 text-teal-600" />
                <span>{branch.email ?? 'No email configured'}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-700">
                <Globe className="h-4 w-4 text-teal-600" />
                <span>Timezone: {branch.timezone}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Opening Hours" description="Configured operating hours by day." />
          <CardContent>
            {openingHoursEntries.length === 0 ? (
              <p className="text-sm text-slate-500">No opening hours configured for this branch.</p>
            ) : (
              <dl className="space-y-2 text-sm">
                {openingHoursEntries.map(([day, hours]) => (
                  <div key={day} className="flex items-center justify-between border-b border-slate-100 pb-1.5 last:border-0">
                    <dt className="font-medium capitalize text-slate-700">{day}</dt>
                    <dd className="text-slate-600">{hours}</dd>
                  </div>
                ))}
              </dl>
            )}
          </CardContent>
        </Card>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader
            title="Assigned Users & Staff Access"
            description="Users granted branch-level access to operate at this location."
            action={
              <Button
                size="sm"
                leftIcon={<UserPlus className="h-4 w-4" />}
                disabled={!branch.isActive}
                onClick={() => setIsAssignOpen(true)}
              >
                Assign user
              </Button>
            }
          />
          <CardContent>
            {usersQuery.isLoading ? (
              <LoadingState message="Loading branch users..." />
            ) : usersQuery.isError ? (
              <ErrorState
                title="Unable to load branch users"
                message={getApiErrorMessage(usersQuery.error)}
                onRetry={() => void usersQuery.refetch()}
              />
            ) : (usersQuery.data ?? []).length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-6 w-6" />}
                title="No users assigned"
                description="Assign staff or administrators to grant branch-level operational access."
                action={
                  <Button
                    size="sm"
                    disabled={!branch.isActive}
                    onClick={() => setIsAssignOpen(true)}
                    leftIcon={<UserPlus className="h-4 w-4" />}
                  >
                    Assign user
                  </Button>
                }
              />
            ) : (
              <DataTable
                data={usersQuery.data ?? []}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: 'user',
                    header: 'User',
                    render: (row) => (
                      <div>
                        <p className="font-semibold text-slate-900">
                          {row.user.firstName} {row.user.lastName}
                        </p>
                        <p className="text-xs text-slate-500">{row.user.email}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'role',
                    header: 'Role',
                    render: (row) => <Badge tone="sky">{row.user.role.name}</Badge>,
                  },
                  {
                    key: 'primary',
                    header: 'Assignment',
                    render: (row) => (
                      <Badge tone={row.isPrimary ? 'emerald' : 'neutral'}>
                        {row.isPrimary ? 'Primary' : 'Secondary'}
                      </Badge>
                    ),
                  },
                  {
                    key: 'grantedAt',
                    header: 'Granted',
                    render: (row) => (
                      <span className="text-xs text-slate-600">
                        {new Date(row.grantedAt).toLocaleDateString()}
                      </span>
                    ),
                  },
                  {
                    key: 'actions',
                    header: 'Actions',
                    render: (row) => (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        isLoading={revokingUserId === row.userId}
                        leftIcon={<UserX className="h-3.5 w-3.5" />}
                        onClick={() => revokeMutation.mutate(row.userId)}
                      >
                        Revoke
                      </Button>
                    ),
                  },
                ]}
              />
            )}
          </CardContent>
        </Card>
      )}

      <BranchFormModal
        open={isEditOpen}
        branch={branch}
        onClose={() => setIsEditOpen(false)}
        onSuccess={(saved) => setBanner(`Branch ${saved.code} updated successfully.`)}
      />

      <AssignUserBranchModal
        open={isAssignOpen}
        branchId={branch.id}
        branchName={branch.name}
        onClose={() => setIsAssignOpen(false)}
        onSuccess={(assignment) =>
          setBanner(
            `Assigned ${assignment.user.firstName} ${assignment.user.lastName} to ${branch.name}.`,
          )
        }
      />
    </div>
  );
}

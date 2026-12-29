import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ListOrdered,
  Megaphone,
  Play,
  Plus,
  Radio,
  SkipForward,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { AssignQueueDoctorModal } from '@/components/queues/AssignQueueDoctorModal';
import { CreateQueueEntryModal } from '@/components/queues/CreateQueueEntryModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { useQueueSocket } from '@/hooks/useQueueSocket';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { queuesService } from '@/services/queues.service';
import {
  QUEUE_PRIORITY_LABELS,
  QUEUE_STATUS_LABELS,
  QUEUE_TYPE_LABELS,
  type QueueEntryRecord,
  type QueueStatus,
  type QueueType,
} from '@/types/queue.types';

function getQueueStatusTone(status: QueueStatus) {
  switch (status) {
    case 'COMPLETED':
      return 'emerald' as const;
    case 'IN_SERVICE':
      return 'teal' as const;
    case 'CALLED':
      return 'sky' as const;
    case 'WAITING':
      return 'amber' as const;
    case 'SKIPPED':
    case 'CANCELLED':
      return 'rose' as const;
  }
}

export function LiveQueuePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const canCreateOrAssignOrCancel = user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';
  const canStart =
    user?.role === 'DOCTOR' || user?.role === 'LAB_TECHNICIAN' || user?.role === 'ADMIN';

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
  });

  const branchOptions = useMemo(() => {
    const all = branchesQuery.data ?? [];
    if (user?.role !== 'ADMIN' && (user?.branches.length ?? 0) > 0) {
      const allowed = new Set(user!.branches.map((b) => b.branchId));
      return all.filter((b) => allowed.has(b.id));
    }
    return all;
  }, [branchesQuery.data, user]);

  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const effectiveBranchId =
    selectedBranchId || user?.branches[0]?.branchId || branchOptions[0]?.id || '';

  const [queueType, setQueueType] = useState<QueueType>('CONSULTATION');
  const [statusFilter, setStatusFilter] = useState<QueueStatus | ''>('');
  const [queueDate, setQueueDate] = useState('');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [assigningEntry, setAssigningEntry] = useState<QueueEntryRecord | null>(null);
  const [busyEntryId, setBusyEntryId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { connected } = useQueueSocket({
    branchId: effectiveBranchId || undefined,
    doctorId: user?.doctorId ?? undefined,
    enabled: Boolean(effectiveBranchId),
  });

  const doctorScopeId = user?.role === 'DOCTOR' && user.doctorId ? user.doctorId : undefined;

  const snapshotQuery = useQuery({
    queryKey: ['queue-snapshot', { effectiveBranchId, queueType, statusFilter, queueDate, doctorScopeId }],
    queryFn: () =>
      queuesService.getSnapshot({
        branchId: effectiveBranchId,
        queueType,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(queueDate ? { queueDate } : {}),
        ...(doctorScopeId ? { doctorId: doctorScopeId } : {}),
      }),
    enabled: Boolean(effectiveBranchId),
  });

  const callNextMutation = useMutation({
    mutationFn: () =>
      queuesService.callNext({
        branchId: effectiveBranchId,
        queueType,
        ...(queueDate ? { queueDate } : {}),
        ...(user?.role === 'DOCTOR' && user.doctorId ? { doctorId: user.doctorId } : {}),
      }),
    onMutate: () => setActionError(null),
    onSuccess: (entry) => {
      void queryClient.invalidateQueries({ queryKey: ['queue-snapshot'] });
      setBanner(
        `Called token ${entry.tokenCode} (${entry.patient.firstName} ${entry.patient.lastName}).`,
      );
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  const entryActionMutation = useMutation({
    mutationFn: async ({
      entryId,
      action,
    }: {
      entryId: string;
      action: 'start' | 'complete' | 'skip' | 'cancel';
    }) => {
      switch (action) {
        case 'start':
          return queuesService.startConsultation(entryId);
        case 'complete':
          return queuesService.complete(entryId);
        case 'skip':
          return queuesService.skip(entryId);
        case 'cancel':
          return queuesService.cancel(entryId);
      }
    },
    onMutate: ({ entryId }) => {
      setBusyEntryId(entryId);
      setActionError(null);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['queue-snapshot'] });
      setBanner(
        `Token ${updated.tokenCode} updated to ${QUEUE_STATUS_LABELS[updated.status]}.`,
      );
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
    onSettled: () => setBusyEntryId(null),
  });

  const snapshot = snapshotQuery.data;
  const entries = snapshot?.entries ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Live Queue</h1>
            <Badge tone={connected ? 'emerald' : 'neutral'}>
              <Radio className="mr-1 h-3 w-3" />
              {connected ? 'Real-Time Connected' : 'Sync Ready'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Manage branch serial tokens, call next patients, and track estimated wait times.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            leftIcon={<Megaphone className="h-4 w-4" />}
            disabled={!effectiveBranchId}
            isLoading={callNextMutation.isPending}
            onClick={() => callNextMutation.mutate()}
          >
            Call next
          </Button>
          {canCreateOrAssignOrCancel && (
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              disabled={!effectiveBranchId}
              onClick={() => setIsCreateOpen(true)}
            >
              Issue token
            </Button>
          )}
        </div>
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

      <Card>
        <CardHeader title="Queue Filters" description="Select branch, queue type, status, and date." />
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Queue branch"
              value={effectiveBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            >
              {branchOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            <select
              aria-label="Queue type"
              value={queueType}
              onChange={(e) => setQueueType(e.target.value as QueueType)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            >
              {Object.entries(QUEUE_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Queue status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as QueueStatus | '')}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            >
              <option value="">All statuses</option>
              {Object.entries(QUEUE_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Queue date"
              value={queueDate}
              onChange={(e) => setQueueDate(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>
        </CardContent>
      </Card>

      {snapshot && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Waiting</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">{snapshot.summary.waiting}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Called</p>
              <p className="mt-1 text-2xl font-bold text-sky-700">{snapshot.summary.called}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">In Service</p>
              <p className="mt-1 text-2xl font-bold text-teal-700">{snapshot.summary.inService}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Completed</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{snapshot.summary.completed}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Avg Service</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {snapshot.averageServiceMinutes}m
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {!effectiveBranchId ? (
        <EmptyState
          icon={<ListOrdered className="h-6 w-6" />}
          title="No branch available"
          description="Assign a branch to view or manage live queues."
        />
      ) : snapshotQuery.isLoading ? (
        <LoadingState message="Loading live queue..." />
      ) : snapshotQuery.isError ? (
        <ErrorState
          title="Unable to load queue"
          message={getApiErrorMessage(snapshotQuery.error)}
          onRetry={() => void snapshotQuery.refetch()}
        />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<ListOrdered className="h-6 w-6" />}
          title="Queue is empty"
          description="No queue tokens match the selected branch, queue type, and date."
          action={
            canCreateOrAssignOrCancel ? (
              <Button onClick={() => setIsCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Issue token
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardHeader
            title={`${snapshot?.branchName ?? 'Branch'} · ${QUEUE_TYPE_LABELS[queueType]} Queue`}
            description={`Queue Date: ${snapshot?.queueDate}`}
          />
          <CardContent>
            <DataTable
              data={entries}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'token',
                  header: 'Token',
                  render: (row) => (
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-slate-900">{row.tokenCode}</span>
                        {row.priority !== 'NORMAL' && (
                          <Badge tone="rose">{QUEUE_PRIORITY_LABELS[row.priority]}</Badge>
                        )}
                      </div>
                      {row.queuePosition != null && (
                        <p className="text-xs text-slate-500">
                          Pos #{row.queuePosition} · Est. {row.estimatedWaitMinutes ?? 0}m
                        </p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'patient',
                  header: 'Patient',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-slate-900">
                        {row.patient.firstName} {row.patient.lastName}
                      </p>
                      <p className="text-xs text-slate-500">{row.patient.patientCode}</p>
                    </div>
                  ),
                },
                {
                  key: 'doctor',
                  header: 'Doctor & Room',
                  render: (row) => (
                    <div className="text-xs text-slate-600">
                      <p className="font-medium text-slate-800">
                        {row.doctor
                          ? `Dr. ${row.doctor.user.firstName} ${row.doctor.user.lastName}`
                          : 'Unassigned'}
                      </p>
                      {row.roomNumber && <p>Room {row.roomNumber}</p>}
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <Badge tone={getQueueStatusTone(row.status)}>
                      {QUEUE_STATUS_LABELS[row.status]}
                    </Badge>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (row) => {
                    const isBusy = busyEntryId === row.id;
                    const isActive = row.status === 'WAITING' || row.status === 'CALLED';
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canCreateOrAssignOrCancel && isActive && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                            onClick={() => setAssigningEntry(row)}
                          >
                            Assign
                          </Button>
                        )}
                        {canStart && (row.status === 'CALLED' || row.status === 'WAITING') && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={isBusy}
                            leftIcon={<Play className="h-3.5 w-3.5" />}
                            onClick={() =>
                              entryActionMutation.mutate({ entryId: row.id, action: 'start' })
                            }
                          >
                            Start
                          </Button>
                        )}
                        {(row.status === 'IN_SERVICE' || row.status === 'CALLED') && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={isBusy}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() =>
                              entryActionMutation.mutate({ entryId: row.id, action: 'complete' })
                            }
                          >
                            Complete
                          </Button>
                        )}
                        {isActive && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={isBusy}
                            leftIcon={<SkipForward className="h-3.5 w-3.5" />}
                            onClick={() =>
                              entryActionMutation.mutate({ entryId: row.id, action: 'skip' })
                            }
                          >
                            Skip
                          </Button>
                        )}
                        {canCreateOrAssignOrCancel && isActive && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={isBusy}
                            leftIcon={<XCircle className="h-3.5 w-3.5" />}
                            onClick={() =>
                              entryActionMutation.mutate({ entryId: row.id, action: 'cancel' })
                            }
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    );
                  },
                },
              ]}
            />
          </CardContent>
        </Card>
      )}

      <CreateQueueEntryModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        branchId={effectiveBranchId}
        branchOptions={branchOptions}
        onSuccess={(created) =>
          setBanner(
            `Issued token ${created.tokenCode} for ${created.patient.firstName} ${created.patient.lastName}.`,
          )
        }
      />

      <AssignQueueDoctorModal
        open={Boolean(assigningEntry)}
        entry={assigningEntry}
        onClose={() => setAssigningEntry(null)}
        onSuccess={(updated) =>
          setBanner(`Assigned doctor to token ${updated.tokenCode}.`)
        }
      />
    </div>
  );
}

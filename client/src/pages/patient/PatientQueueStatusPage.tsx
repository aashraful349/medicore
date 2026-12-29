import { useQuery } from '@tanstack/react-query';
import { Clock, ListOrdered, Radio } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { useQueueSocket } from '@/hooks/useQueueSocket';
import { getApiErrorMessage } from '@/services/api-client';
import { queuesService } from '@/services/queues.service';
import { QUEUE_STATUS_LABELS, QUEUE_TYPE_LABELS } from '@/types/queue.types';

export function PatientQueueStatusPage() {
  const { user } = useAuth();
  const patientId = user?.patientId ?? '';

  const { connected } = useQueueSocket({
    patientId: patientId || undefined,
    enabled: Boolean(patientId),
  });

  const positionsQuery = useQuery({
    queryKey: ['patient-queue-positions', patientId],
    queryFn: () => queuesService.getPatientPositions(patientId),
    enabled: Boolean(patientId),
  });

  if (!patientId) {
    return (
      <EmptyState
        icon={<ListOrdered className="h-6 w-6" />}
        title="No patient profile linked"
        description="Your account does not have an active patient profile."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">My Queue Status</h1>
            <Badge tone={connected ? 'emerald' : 'neutral'}>
              <Radio className="mr-1 h-3 w-3" />
              {connected ? 'Live Updates' : 'Auto Refresh'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Track your active visit token, queue position, and estimated waiting time.
          </p>
        </div>
      </div>

      {positionsQuery.isLoading ? (
        <LoadingState message="Loading your queue position..." />
      ) : positionsQuery.isError ? (
        <ErrorState
          title="Unable to load queue status"
          message={getApiErrorMessage(positionsQuery.error)}
          onRetry={() => void positionsQuery.refetch()}
        />
      ) : (positionsQuery.data ?? []).length === 0 ? (
        <EmptyState
          icon={<ListOrdered className="h-6 w-6" />}
          title="No active queue tokens"
          description="You do not have any active queue entries today."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(positionsQuery.data ?? []).map((item) => (
            <Card key={item.queueEntryId}>
              <CardHeader
                title={`Token ${item.tokenCode}`}
                description={`${QUEUE_TYPE_LABELS[item.queueType]} · ${item.queueDate}`}
                action={
                  <Badge
                    tone={
                      item.status === 'CALLED'
                        ? 'sky'
                        : item.status === 'IN_SERVICE'
                          ? 'teal'
                          : 'amber'
                    }
                  >
                    {QUEUE_STATUS_LABELS[item.status]}
                  </Badge>
                }
              />
              <CardContent className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Position</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">#{item.position}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Ahead</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{item.patientsAhead}</p>
                </div>
                <div className="rounded-lg bg-teal-50 p-3">
                  <p className="flex items-center justify-center gap-1 text-xs text-teal-700">
                    <Clock className="h-3.5 w-3.5" />
                    Est. Wait
                  </p>
                  <p className="mt-1 text-xl font-bold text-teal-800">
                    {item.estimatedWaitMinutes}m
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

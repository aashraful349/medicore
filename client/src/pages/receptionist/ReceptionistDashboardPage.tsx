import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CreditCard, ListOrdered, Users } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { dashboardService } from '@/services/dashboard.service';

export function ReceptionistDashboardPage() {
  const { selectedBranchId } = useAuth();

  const queueQuery = useQuery({
    queryKey: ['receptionist-queue-snapshot', selectedBranchId],
    queryFn: () => dashboardService.getQueueSnapshot(selectedBranchId!),
    enabled: Boolean(selectedBranchId),
  });

  const appointmentsQuery = useQuery({
    queryKey: ['receptionist-appointments', selectedBranchId],
    queryFn: () => dashboardService.getAppointments({ branchId: selectedBranchId, limit: 10 }),
    enabled: Boolean(selectedBranchId),
  });

  const invoicesQuery = useQuery({
    queryKey: ['receptionist-invoices', selectedBranchId],
    queryFn: () => dashboardService.getInvoices({ branchId: selectedBranchId, limit: 10 }),
    enabled: Boolean(selectedBranchId),
  });

  if (!selectedBranchId) {
    return (
      <EmptyState
        title="No active branch assigned"
        description="Contact an administrator to assign branch access to your receptionist account."
      />
    );
  }

  const isLoading =
    queueQuery.isLoading || appointmentsQuery.isLoading || invoicesQuery.isLoading;
  const firstError = queueQuery.error ?? appointmentsQuery.error ?? invoicesQuery.error;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Front Desk Operations</h1>
        <p className="mt-1 text-sm text-slate-500">
          Branch-scoped patient check-ins, live queue snapshot, and billing activity.
        </p>
      </div>

      {isLoading && <LoadingState message="Loading branch front-desk metrics..." />}

      {!isLoading && firstError && (
        <ErrorState
          title="Could not load branch operations"
          message={getApiErrorMessage(firstError)}
          onRetry={() => {
            void queueQuery.refetch();
            void appointmentsQuery.refetch();
            void invoicesQuery.refetch();
          }}
        />
      )}

      {!isLoading && !firstError && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Queue Today"
              value={queueQuery.data?.summary.total ?? 0}
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Waiting in Queue"
              value={queueQuery.data?.summary.waiting ?? 0}
              icon={<ListOrdered className="h-5 w-5" />}
            />
            <StatCard
              label="Branch Appointments"
              value={appointmentsQuery.data?.meta?.total ?? appointmentsQuery.data?.data.length ?? 0}
              icon={<CalendarCheck className="h-5 w-5" />}
            />
            <StatCard
              label="Branch Invoices"
              value={invoicesQuery.data?.meta?.total ?? invoicesQuery.data?.data.length ?? 0}
              icon={<CreditCard className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Active Branch Queue"
              description={
                queueQuery.data
                  ? `${queueQuery.data.branchName} • Avg service time: ${queueQuery.data.averageServiceMinutes}m`
                  : undefined
              }
            />
            <CardContent>
              {(queueQuery.data?.entries.length ?? 0) === 0 ? (
                <EmptyState
                  title="Queue is currently empty"
                  description="Check in an appointment or issue a new queue token to see live entries here."
                />
              ) : (
                <DataTable
                  rowKey={(row) => row.id}
                  data={queueQuery.data?.entries ?? []}
                  columns={[
                    {
                      key: 'token',
                      header: 'Token',
                      render: (row) => (
                        <span className="font-semibold text-slate-900">{row.tokenCode}</span>
                      ),
                    },
                    {
                      key: 'patient',
                      header: 'Patient',
                      render: (row) =>
                        row.patient
                          ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientCode})`
                          : '—',
                    },
                    {
                      key: 'priority',
                      header: 'Priority',
                      render: (row) => (
                        <Badge tone={row.priority === 'EMERGENCY' ? 'rose' : row.priority === 'URGENT' ? 'amber' : 'neutral'}>
                          {row.priority}
                        </Badge>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => <Badge tone="teal">{row.status}</Badge>,
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

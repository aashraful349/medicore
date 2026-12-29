import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, CalendarCheck, CreditCard, ListOrdered, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Branch Reception
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Front Desk Operations
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Branch-scoped patient check-ins, live queue snapshot, and billing activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/receptionist/patients">
            <Button variant="outline" size="sm">
              Patients
            </Button>
          </Link>
          <Link to="/receptionist/appointments">
            <Button variant="outline" size="sm">
              Appointments
            </Button>
          </Link>
          <Link to="/receptionist/queues">
            <Button size="sm">Manage Live Queue</Button>
          </Link>
        </div>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Queue Today"
              value={queueQuery.data?.summary.total ?? 0}
              accent="teal"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Waiting in Queue"
              value={queueQuery.data?.summary.waiting ?? 0}
              accent="amber"
              icon={<ListOrdered className="h-5 w-5" />}
            />
            <StatCard
              label="Branch Appointments"
              value={
                appointmentsQuery.data?.meta?.total ?? appointmentsQuery.data?.data.length ?? 0
              }
              accent="sky"
              icon={<CalendarCheck className="h-5 w-5" />}
            />
            <StatCard
              label="Branch Invoices"
              value={invoicesQuery.data?.meta?.total ?? invoicesQuery.data?.data.length ?? 0}
              accent="emerald"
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
              action={
                <Link
                  to="/receptionist/queues"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Open queue board
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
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
                        <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
                          {row.tokenCode}
                        </span>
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
                        <Badge
                          tone={
                            row.priority === 'EMERGENCY'
                              ? 'rose'
                              : row.priority === 'URGENT'
                                ? 'amber'
                                : 'neutral'
                          }
                          dot
                        >
                          {row.priority}
                        </Badge>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => (
                        <Badge tone="teal" dot>
                          {row.status}
                        </Badge>
                      ),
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

import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, CalendarClock, ClipboardList, Stethoscope } from 'lucide-react';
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

export function DoctorDashboardPage() {
  const { user, selectedBranchId } = useAuth();

  const appointmentsQuery = useQuery({
    queryKey: ['doctor-appointments', selectedBranchId],
    queryFn: () => dashboardService.getAppointments({ branchId: selectedBranchId, limit: 10 }),
  });

  const queueQuery = useQuery({
    queryKey: ['doctor-queue', selectedBranchId, user?.doctorId],
    queryFn: () => dashboardService.getQueueSnapshot(selectedBranchId!, user?.doctorId),
    enabled: Boolean(selectedBranchId),
  });

  const ordersQuery = useQuery({
    queryKey: ['doctor-diagnostic-orders', selectedBranchId],
    queryFn: () => dashboardService.getDiagnosticOrders({ branchId: selectedBranchId, limit: 5 }),
  });

  const isLoading =
    appointmentsQuery.isLoading || queueQuery.isLoading || ordersQuery.isLoading;
  const firstError = appointmentsQuery.error ?? queueQuery.error ?? ordersQuery.error;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Physician Workspace
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Clinical Console — Dr. {user?.lastName ?? 'Physician'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor your consultation queue, scheduled appointments, and diagnostic orders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/doctor/schedule">
            <Button variant="outline" size="sm">
              My Schedule
            </Button>
          </Link>
          <Link to="/doctor/queue">
            <Button size="sm">Open Patient Queue</Button>
          </Link>
        </div>
      </div>

      {isLoading && <LoadingState message="Loading clinical schedule and queue..." />}

      {!isLoading && firstError && (
        <ErrorState
          title="Could not load clinical console"
          message={getApiErrorMessage(firstError)}
          onRetry={() => {
            void appointmentsQuery.refetch();
            void queueQuery.refetch();
            void ordersQuery.refetch();
          }}
        />
      )}

      {!isLoading && !firstError && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label="Patients Waiting"
              value={queueQuery.data?.summary.waiting ?? 0}
              hint="Ready for consultation"
              accent="amber"
              icon={<Stethoscope className="h-5 w-5" />}
            />
            <StatCard
              label="My Appointments"
              value={
                appointmentsQuery.data?.meta?.total ?? appointmentsQuery.data?.data.length ?? 0
              }
              hint="Active branch scope"
              accent="sky"
              icon={<CalendarClock className="h-5 w-5" />}
            />
            <StatCard
              label="Diagnostic Orders"
              value={ordersQuery.data?.meta?.total ?? ordersQuery.data?.data.length ?? 0}
              hint="Submitted lab requests"
              accent="teal"
              icon={<ClipboardList className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Upcoming & Active Appointments"
              description="Filtered by your active branch selection."
              action={
                <Link
                  to="/doctor/appointments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  View all
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <CardContent>
              {(appointmentsQuery.data?.data.length ?? 0) === 0 ? (
                <EmptyState
                  title="No appointments found"
                  description="Appointments assigned to you for the selected branch will appear here."
                />
              ) : (
                <DataTable
                  rowKey={(row) => row.id}
                  data={appointmentsQuery.data?.data ?? []}
                  columns={[
                    {
                      key: 'number',
                      header: 'Appointment',
                      render: (row) => (
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {row.appointmentNumber}
                        </span>
                      ),
                    },
                    {
                      key: 'patient',
                      header: 'Patient',
                      render: (row) =>
                        row.patient ? `${row.patient.firstName} ${row.patient.lastName}` : '—',
                    },
                    {
                      key: 'type',
                      header: 'Type',
                      render: (row) => <Badge tone="neutral">{row.type}</Badge>,
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => (
                        <Badge tone="sky" dot>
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

import { useQuery } from '@tanstack/react-query';
import { CalendarClock, ClipboardList, Stethoscope } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/Badge';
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
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Clinical Console — Dr. {user?.lastName ?? 'Physician'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor your consultation queue, scheduled appointments, and diagnostic orders.
        </p>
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
              icon={<Stethoscope className="h-5 w-5" />}
            />
            <StatCard
              label="My Appointments"
              value={appointmentsQuery.data?.meta?.total ?? appointmentsQuery.data?.data.length ?? 0}
              icon={<CalendarClock className="h-5 w-5" />}
            />
            <StatCard
              label="Diagnostic Orders"
              value={ordersQuery.data?.meta?.total ?? ordersQuery.data?.data.length ?? 0}
              icon={<ClipboardList className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Upcoming & Active Appointments"
              description="Filtered by your active branch selection."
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
                        <span className="font-medium text-slate-900">{row.appointmentNumber}</span>
                      ),
                    },
                    {
                      key: 'patient',
                      header: 'Patient',
                      render: (row) =>
                        row.patient
                          ? `${row.patient.firstName} ${row.patient.lastName}`
                          : '—',
                    },
                    {
                      key: 'type',
                      header: 'Type',
                      render: (row) => row.type,
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => <Badge tone="sky">{row.status}</Badge>,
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

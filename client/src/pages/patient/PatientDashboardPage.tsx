import { useQuery } from '@tanstack/react-query';
import { Calendar, FileText, Receipt } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { dashboardService } from '@/services/dashboard.service';

export function PatientDashboardPage() {
  const { user } = useAuth();

  const appointmentsQuery = useQuery({
    queryKey: ['patient-dashboard-appointments'],
    queryFn: () => dashboardService.getAppointments({ limit: 5 }),
  });

  const reportsQuery = useQuery({
    queryKey: ['patient-dashboard-reports'],
    queryFn: () => dashboardService.getDiagnosticReports({ limit: 5 }),
  });

  const invoicesQuery = useQuery({
    queryKey: ['patient-dashboard-invoices'],
    queryFn: () => dashboardService.getInvoices({ limit: 10 }),
  });

  const isLoading =
    appointmentsQuery.isLoading || reportsQuery.isLoading || invoicesQuery.isLoading;
  const firstError =
    appointmentsQuery.error ?? reportsQuery.error ?? invoicesQuery.error;

  const totalAppointments =
    appointmentsQuery.data?.meta?.total ?? appointmentsQuery.data?.data.length ?? 0;
  const totalReports =
    reportsQuery.data?.meta?.total ?? reportsQuery.data?.data.length ?? 0;
  const outstandingTotal = (invoicesQuery.data?.data ?? []).reduce(
    (sum, inv) => sum + Number(inv.balanceDue || 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome back, {user?.firstName ?? 'Patient'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Centralized overview of your appointments, published lab reports, and invoices.
        </p>
      </div>

      {isLoading && <LoadingState message="Loading your MediCore health summary..." />}

      {!isLoading && firstError && (
        <ErrorState
          title="Could not load dashboard data"
          message={getApiErrorMessage(firstError)}
          onRetry={() => {
            void appointmentsQuery.refetch();
            void reportsQuery.refetch();
            void invoicesQuery.refetch();
          }}
        />
      )}

      {!isLoading && !firstError && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label="Appointments"
              value={totalAppointments}
              hint="Across all MediCore branches"
              icon={<Calendar className="h-5 w-5" />}
            />
            <StatCard
              label="Published Reports"
              value={totalReports}
              hint="Approved diagnostic results"
              icon={<FileText className="h-5 w-5" />}
            />
            <StatCard
              label="Outstanding Balance"
              value={`$${outstandingTotal.toFixed(2)}`}
              hint="Pending invoice balance"
              icon={<Receipt className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Recent Appointments"
              description="Your latest scheduled and completed visits."
            />
            <CardContent>
              {(appointmentsQuery.data?.data.length ?? 0) === 0 ? (
                <EmptyState
                  title="No appointments yet"
                  description="Your upcoming and past appointments across MediCore branches will appear here."
                />
              ) : (
                <DataTable
                  rowKey={(row) => row.id}
                  data={appointmentsQuery.data?.data ?? []}
                  columns={[
                    {
                      key: 'number',
                      header: 'Reference',
                      render: (row) => (
                        <span className="font-medium text-slate-900">{row.appointmentNumber}</span>
                      ),
                    },
                    {
                      key: 'doctor',
                      header: 'Physician',
                      render: (row) =>
                        row.doctor
                          ? `Dr. ${row.doctor.user.firstName} ${row.doctor.user.lastName}`
                          : '—',
                    },
                    {
                      key: 'branch',
                      header: 'Branch',
                      render: (row) => row.branch?.name ?? '—',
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

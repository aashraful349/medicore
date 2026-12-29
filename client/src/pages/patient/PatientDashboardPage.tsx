import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Calendar, FileText, Receipt } from 'lucide-react';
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Patient Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Welcome back, {user?.firstName ?? 'Patient'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Centralized overview of your appointments, published lab reports, and invoices.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/patient/reports">
            <Button variant="outline" size="sm">
              Lab Reports
            </Button>
          </Link>
          <Link to="/patient/appointments">
            <Button size="sm">Book Appointment</Button>
          </Link>
        </div>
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
              accent="sky"
              icon={<Calendar className="h-5 w-5" />}
            />
            <StatCard
              label="Published Reports"
              value={totalReports}
              hint="Approved diagnostic results"
              accent="teal"
              icon={<FileText className="h-5 w-5" />}
            />
            <StatCard
              label="Outstanding Balance"
              value={`$${outstandingTotal.toFixed(2)}`}
              hint="Pending invoice balance"
              accent={outstandingTotal > 0 ? 'amber' : 'emerald'}
              icon={<Receipt className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Recent Appointments"
              description="Your latest scheduled and completed visits."
              action={
                <Link
                  to="/patient/appointments"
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
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {row.appointmentNumber}
                        </span>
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

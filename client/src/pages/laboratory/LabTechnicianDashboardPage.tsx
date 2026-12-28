import { useQuery } from '@tanstack/react-query';
import { FlaskConical, TestTube2 } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { dashboardService } from '@/services/dashboard.service';

export function LabTechnicianDashboardPage() {
  const { selectedBranchId } = useAuth();

  const ordersQuery = useQuery({
    queryKey: ['lab-tech-orders', selectedBranchId],
    queryFn: () => dashboardService.getDiagnosticOrders({ branchId: selectedBranchId, limit: 10 }),
  });

  const reportsQuery = useQuery({
    queryKey: ['lab-tech-reports', selectedBranchId],
    queryFn: () => dashboardService.getDiagnosticReports({ branchId: selectedBranchId, limit: 10 }),
  });

  const isLoading = ordersQuery.isLoading || reportsQuery.isLoading;
  const firstError = ordersQuery.error ?? reportsQuery.error;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Laboratory Workbench</h1>
        <p className="mt-1 text-sm text-slate-500">
          Collect samples, track processing status, enter test results, and submit reports.
        </p>
      </div>

      {isLoading && <LoadingState message="Loading laboratory orders..." />}

      {!isLoading && firstError && (
        <ErrorState
          title="Could not load laboratory workbench"
          message={getApiErrorMessage(firstError)}
          onRetry={() => {
            void ordersQuery.refetch();
            void reportsQuery.refetch();
          }}
        />
      )}

      {!isLoading && !firstError && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              label="Diagnostic Orders"
              value={ordersQuery.data?.meta?.total ?? ordersQuery.data?.data.length ?? 0}
              icon={<TestTube2 className="h-5 w-5" />}
            />
            <StatCard
              label="Lab Reports"
              value={reportsQuery.data?.meta?.total ?? reportsQuery.data?.data.length ?? 0}
              icon={<FlaskConical className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Recent Diagnostic Orders"
              description="Orders scoped to your authorized branches."
            />
            <CardContent>
              {(ordersQuery.data?.data.length ?? 0) === 0 ? (
                <EmptyState
                  title="No diagnostic orders"
                  description="New diagnostic orders created by receptionists or doctors will appear here."
                />
              ) : (
                <DataTable
                  rowKey={(row) => row.id}
                  data={ordersQuery.data?.data ?? []}
                  columns={[
                    {
                      key: 'orderNumber',
                      header: 'Order #',
                      render: (row) => (
                        <span className="font-medium text-slate-900">{row.orderNumber}</span>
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
                      key: 'priority',
                      header: 'Priority',
                      render: (row) => (
                        <Badge tone={row.priority === 'STAT' ? 'rose' : row.priority === 'URGENT' ? 'amber' : 'neutral'}>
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

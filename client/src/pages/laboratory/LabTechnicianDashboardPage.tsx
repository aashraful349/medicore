import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, FlaskConical, TestTube2 } from 'lucide-react';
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Diagnostics &amp; Processing
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Laboratory Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Collect samples, track processing status, enter test results, and submit reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/laboratory/drafts">
            <Button variant="outline" size="sm">
              Draft Reports
            </Button>
          </Link>
          <Link to="/laboratory/samples">
            <Button size="sm">Sample Queue</Button>
          </Link>
        </div>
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
              hint="Active branch sample pipeline"
              accent="sky"
              icon={<TestTube2 className="h-5 w-5" />}
            />
            <StatCard
              label="Lab Reports"
              value={reportsQuery.data?.meta?.total ?? reportsQuery.data?.data.length ?? 0}
              hint="Draft & submitted reports"
              accent="teal"
              icon={<FlaskConical className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Recent Diagnostic Orders"
              description="Orders scoped to your authorized branches."
              action={
                <Link
                  to="/laboratory/samples"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Open queue
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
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
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {row.orderNumber}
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
                      key: 'priority',
                      header: 'Priority',
                      render: (row) => (
                        <Badge
                          tone={
                            row.priority === 'STAT'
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

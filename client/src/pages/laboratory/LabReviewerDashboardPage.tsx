import { useQuery } from '@tanstack/react-query';
import { CheckSquare, FileCheck2 } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { dashboardService } from '@/services/dashboard.service';

export function LabReviewerDashboardPage() {
  const { selectedBranchId } = useAuth();

  const pendingQuery = useQuery({
    queryKey: ['lab-reviewer-pending', selectedBranchId],
    queryFn: () =>
      dashboardService.getDiagnosticReports({
        branchId: selectedBranchId,
        status: 'SUBMITTED_FOR_REVIEW',
        limit: 10,
      }),
  });

  const approvedQuery = useQuery({
    queryKey: ['lab-reviewer-approved', selectedBranchId],
    queryFn: () =>
      dashboardService.getDiagnosticReports({
        branchId: selectedBranchId,
        status: 'APPROVED',
        limit: 10,
      }),
  });

  const isLoading = pendingQuery.isLoading || approvedQuery.isLoading;
  const firstError = pendingQuery.error ?? approvedQuery.error;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Diagnostic Report Review</h1>
        <p className="mt-1 text-sm text-slate-500">
          Evaluate submitted reports, request revisions, approve, and publish to patients.
        </p>
      </div>

      {isLoading && <LoadingState message="Loading diagnostic review queue..." />}

      {!isLoading && firstError && (
        <ErrorState
          title="Could not load review queue"
          message={getApiErrorMessage(firstError)}
          onRetry={() => {
            void pendingQuery.refetch();
            void approvedQuery.refetch();
          }}
        />
      )}

      {!isLoading && !firstError && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              label="Awaiting Review"
              value={pendingQuery.data?.meta?.total ?? pendingQuery.data?.data.length ?? 0}
              icon={<CheckSquare className="h-5 w-5" />}
            />
            <StatCard
              label="Approved Reports"
              value={approvedQuery.data?.meta?.total ?? approvedQuery.data?.data.length ?? 0}
              icon={<FileCheck2 className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Submitted Reports Pending Review"
              description="Reports authored by laboratory technicians awaiting reviewer sign-off."
            />
            <CardContent>
              {(pendingQuery.data?.data.length ?? 0) === 0 ? (
                <EmptyState
                  title="No reports awaiting review"
                  description="Submitted diagnostic reports will appear here for approval or revision feedback."
                />
              ) : (
                <DataTable
                  rowKey={(row) => row.id}
                  data={pendingQuery.data?.data ?? []}
                  columns={[
                    {
                      key: 'reportNumber',
                      header: 'Report #',
                      render: (row) => (
                        <span className="font-medium text-slate-900">{row.reportNumber}</span>
                      ),
                    },
                    {
                      key: 'order',
                      header: 'Order #',
                      render: (row) => row.testOrder?.orderNumber ?? '—',
                    },
                    {
                      key: 'version',
                      header: 'Version',
                      render: (row) => `v${row.version}`,
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => <Badge tone="amber">{row.status}</Badge>,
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

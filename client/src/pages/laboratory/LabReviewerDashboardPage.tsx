import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, CheckSquare, FileCheck2 } from 'lucide-react';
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Quality Assurance
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Diagnostic Report Review
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Evaluate submitted reports, request revisions, approve, and publish to patients.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/laboratory/published">
            <Button variant="outline" size="sm">
              Published Reports
            </Button>
          </Link>
          <Link to="/laboratory/approvals">
            <Button size="sm">Review Approvals</Button>
          </Link>
        </div>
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
              hint="Requires reviewer sign-off"
              accent="amber"
              icon={<CheckSquare className="h-5 w-5" />}
            />
            <StatCard
              label="Approved Reports"
              value={approvedQuery.data?.meta?.total ?? approvedQuery.data?.data.length ?? 0}
              hint="Cleared for release"
              accent="emerald"
              icon={<FileCheck2 className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Submitted Reports Pending Review"
              description="Reports authored by laboratory technicians awaiting reviewer sign-off."
              action={
                <Link
                  to="/laboratory/approvals"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Review queue
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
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
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {row.reportNumber}
                        </span>
                      ),
                    },
                    {
                      key: 'order',
                      header: 'Order #',
                      render: (row) => (
                        <span className="tabular-nums">{row.testOrder?.orderNumber ?? '—'}</span>
                      ),
                    },
                    {
                      key: 'version',
                      header: 'Version',
                      render: (row) => <Badge tone="neutral">v{row.version}</Badge>,
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => (
                        <Badge tone="amber" dot>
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

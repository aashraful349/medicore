import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FileText, Pencil, Send, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { ReportFormModal } from '@/components/diagnostics/ReportFormModal';
import { ReviewReportModal } from '@/components/diagnostics/ReviewReportModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { diagnosticsService } from '@/services/diagnostics.service';
import type { DiagnosticReportRecord, DiagnosticReportStatus } from '@/types/diagnostic.types';

export interface DiagnosticReportsPageProps {
  title?: string;
  description?: string;
  defaultStatus?: DiagnosticReportStatus | '';
  publishedOnly?: boolean;
}

export function DiagnosticReportsPage({
  title = 'Diagnostic Reports',
  description = 'View, edit, review, and publish laboratory diagnostic reports.',
  defaultStatus = '',
  publishedOnly = false,
}: DiagnosticReportsPageProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const isTechOrAdmin = user?.role === 'LAB_TECHNICIAN' || user?.role === 'ADMIN';
  const isReviewerOrAdmin = user?.role === 'LAB_REVIEWER' || user?.role === 'ADMIN';

  const [statusFilter, setStatusFilter] = useState<DiagnosticReportStatus | ''>(defaultStatus);
  const [page, setPage] = useState(1);
  const [editingReport, setEditingReport] = useState<DiagnosticReportRecord | null>(null);
  const [reviewingReport, setReviewingReport] = useState<DiagnosticReportRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reportsQuery = useQuery({
    queryKey: ['diagnostic-reports', { statusFilter, publishedOnly, page }],
    queryFn: () =>
      diagnosticsService.listReports({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(publishedOnly ? { publishedOnly: true } : {}),
        page,
        limit: 10,
      }),
  });

  const submitMutation = useMutation({
    mutationFn: (reportId: string) => diagnosticsService.submitReport(reportId),
    onMutate: (reportId) => {
      setBusyId(reportId);
      setActionError(null);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-reports'] });
      setBanner(`Report ${updated.reportNumber} submitted for review.`);
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
    onSettled: () => setBusyId(null),
  });

  const publishMutation = useMutation({
    mutationFn: (reportId: string) => diagnosticsService.publishReport(reportId),
    onMutate: (reportId) => {
      setBusyId(reportId);
      setActionError(null);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-reports'] });
      setBanner(`Report ${updated.reportNumber} published.`);
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
    onSettled: () => setBusyId(null),
  });

  const handleDownload = async (report: DiagnosticReportRecord) => {
    try {
      const blob = await diagnosticsService.downloadReportAttachment(report.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${report.reportNumber}-attachment`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    }
  };

  const reports = reportsQuery.data?.data ?? [];
  const meta = reportsQuery.data?.meta;
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {banner}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {actionError}
        </div>
      )}

      {!publishedOnly && (
        <Card>
          <CardHeader title="Filter Reports" />
          <CardContent>
            <select
              aria-label="Filter by report status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as DiagnosticReportStatus | '');
                setPage(1);
              }}
              className="block w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED_FOR_REVIEW">Submitted for Review</option>
              <option value="REVISION_REQUESTED">Revision Requested</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </CardContent>
        </Card>
      )}

      {reportsQuery.isLoading ? (
        <LoadingState message="Loading diagnostic reports..." />
      ) : reportsQuery.isError ? (
        <ErrorState
          title="Unable to load reports"
          message={getApiErrorMessage(reportsQuery.error)}
          onRetry={() => void reportsQuery.refetch()}
        />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No reports found"
          description="No diagnostic reports match the selected criteria."
        />
      ) : (
        <Card>
          <CardHeader title={`Reports (${meta?.total ?? reports.length})`} />
          <CardContent className="space-y-4">
            <DataTable
              data={reports}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'report',
                  header: 'Report',
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-slate-900">{row.reportNumber}</p>
                      <p className="text-xs text-slate-500">
                        Order {row.testOrder.orderNumber} · v{row.version}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'patient',
                  header: 'Patient',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-slate-800">
                        {row.testOrder.patient.firstName} {row.testOrder.patient.lastName}
                      </p>
                      <p className="text-xs text-slate-500">{row.testOrder.patient.patientCode}</p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        tone={
                          row.status === 'APPROVED'
                            ? 'emerald'
                            : row.status === 'REJECTED'
                              ? 'rose'
                              : row.status === 'SUBMITTED_FOR_REVIEW'
                                ? 'sky'
                                : 'amber'
                        }
                      >
                        {row.status}
                      </Badge>
                      {row.publishedAt && <Badge tone="teal">Published</Badge>}
                    </div>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (row) => {
                    const isEditable =
                      row.status === 'DRAFT' || row.status === 'REVISION_REQUESTED';
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.attachmentUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<Download className="h-3.5 w-3.5" />}
                            onClick={() => void handleDownload(row)}
                          >
                            Attachment
                          </Button>
                        )}
                        {isTechOrAdmin && isEditable && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              leftIcon={<Pencil className="h-3.5 w-3.5" />}
                              onClick={() => setEditingReport(row)}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              isLoading={busyId === row.id}
                              leftIcon={<Send className="h-3.5 w-3.5" />}
                              onClick={() => submitMutation.mutate(row.id)}
                            >
                              Submit
                            </Button>
                          </>
                        )}
                        {isReviewerOrAdmin && row.status === 'SUBMITTED_FOR_REVIEW' && (
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                            onClick={() => setReviewingReport(row)}
                          >
                            Review
                          </Button>
                        )}
                        {isReviewerOrAdmin && row.status === 'APPROVED' && !row.publishedAt && (
                          <Button
                            size="sm"
                            isLoading={busyId === row.id}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => publishMutation.mutate(row.id)}
                          >
                            Publish
                          </Button>
                        )}
                      </div>
                    );
                  },
                },
              ]}
            />

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span>
                  Page {meta?.page ?? page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <ReportFormModal
        open={Boolean(editingReport)}
        report={editingReport}
        onClose={() => setEditingReport(null)}
        onSuccess={(r) => setBanner(`Draft report ${r.reportNumber} updated.`)}
      />

      <ReviewReportModal
        open={Boolean(reviewingReport)}
        report={reviewingReport}
        onClose={() => setReviewingReport(null)}
        onSuccess={(r) => setBanner(`Report ${r.reportNumber} reviewed (${r.status}).`)}
      />
    </div>
  );
}

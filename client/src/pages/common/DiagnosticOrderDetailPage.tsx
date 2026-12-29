import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FilePlus2, FlaskConical, TestTube2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorState, LoadingState } from '@/components/common/StateViews';
import { CollectSampleModal } from '@/components/diagnostics/CollectSampleModal';
import { EnterResultModal } from '@/components/diagnostics/EnterResultModal';
import { ReportFormModal } from '@/components/diagnostics/ReportFormModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { diagnosticsService } from '@/services/diagnostics.service';
import type { TestOrderItemRecord } from '@/types/diagnostic.types';

export function DiagnosticOrderDetailPage() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const isLabTechOrAdmin = user?.role === 'LAB_TECHNICIAN' || user?.role === 'ADMIN';
  const backPath =
    user?.role === 'LAB_TECHNICIAN' ? '/laboratory/samples' : '/doctor/diagnostics';

  const [isSampleOpen, setIsSampleOpen] = useState(false);
  const [resultItem, setResultItem] = useState<TestOrderItemRecord | null>(null);
  const [isCreateReportOpen, setIsCreateReportOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const orderQuery = useQuery({
    queryKey: ['diagnostic-order', orderId],
    queryFn: () => diagnosticsService.getOrderById(orderId),
    enabled: Boolean(orderId),
  });

  const sampleStatusMutation = useMutation({
    mutationFn: ({ sampleId, status }: { sampleId: string; status: 'IN_TESTING' | 'RECEIVED' }) =>
      diagnosticsService.updateSampleStatus(sampleId, { status }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-order', orderId] });
      setBanner(`Sample ${updated.sampleCode} updated to ${updated.status}.`);
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  if (orderQuery.isLoading) {
    return <LoadingState message="Loading diagnostic order..." />;
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <ErrorState
        title="Unable to load diagnostic order"
        message={getApiErrorMessage(orderQuery.error)}
        onRetry={() => void orderQuery.refetch()}
      />
    );
  }

  const order = orderQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to orders
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{order.orderNumber}</h1>
            <Badge tone={order.priority === 'ROUTINE' ? 'neutral' : 'rose'}>
              {order.priority}
            </Badge>
            <Badge tone="sky">{order.status}</Badge>
          </div>
          <p className="text-sm text-slate-500">
            {order.patient.firstName} {order.patient.lastName} ({order.patient.patientCode}) ·{' '}
            {order.branch.name}
          </p>
        </div>

        {isLabTechOrAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              leftIcon={<TestTube2 className="h-4 w-4" />}
              onClick={() => setIsSampleOpen(true)}
            >
              Collect sample
            </Button>
            <Button
              leftIcon={<FilePlus2 className="h-4 w-4" />}
              onClick={() => setIsCreateReportOpen(true)}
            >
              Create draft report
            </Button>
          </div>
        )}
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

      <Card>
        <CardHeader title="Ordered Tests &amp; Results" />
        <CardContent>
          <DataTable
            data={order.items}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'test',
                header: 'Test',
                render: (row) => (
                  <div>
                    <p className="font-semibold text-slate-900">{row.diagnosticTest.name}</p>
                    <p className="text-xs text-slate-500">
                      {row.diagnosticTest.code} · {row.diagnosticTest.category}
                    </p>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <Badge tone="sky">{row.status}</Badge>,
              },
              {
                key: 'result',
                header: 'Result',
                render: (row) =>
                  row.resultValue ? (
                    <div className="text-sm">
                      <span className="font-semibold text-slate-900">
                        {row.resultValue} {row.resultUnit ?? ''}
                      </span>
                      {row.abnormalFlag && (
                        <Badge
                          tone={row.abnormalFlag === 'NORMAL' ? 'emerald' : 'rose'}
                          className="ml-2"
                        >
                          {row.abnormalFlag}
                        </Badge>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Pending result</span>
                  ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (row) =>
                  isLabTechOrAdmin ? (
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
                      onClick={() => setResultItem(row)}
                    >
                      {row.resultValue ? 'Edit result' : 'Enter result'}
                    </Button>
                  ) : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={`Collected Samples (${order.samples.length})`} />
        <CardContent>
          {order.samples.length === 0 ? (
            <p className="text-sm text-slate-500">No specimen samples collected yet.</p>
          ) : (
            <DataTable
              data={order.samples}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'code',
                  header: 'Sample Code',
                  render: (row) => <span className="font-semibold text-slate-900">{row.sampleCode}</span>,
                },
                {
                  key: 'type',
                  header: 'Type',
                  render: (row) => <Badge tone="neutral">{row.sampleType}</Badge>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <Badge tone={row.status === 'REJECTED' ? 'rose' : 'teal'}>{row.status}</Badge>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (row) =>
                    isLabTechOrAdmin && row.status === 'COLLECTED' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          sampleStatusMutation.mutate({ sampleId: row.id, status: 'IN_TESTING' })
                        }
                      >
                        Start processing
                      </Button>
                    ) : null,
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <CollectSampleModal
        open={isSampleOpen}
        onClose={() => setIsSampleOpen(false)}
        orderId={order.id}
        items={order.items}
        onSuccess={(s) => setBanner(`Sample ${s.sampleCode} collected.`)}
      />

      <EnterResultModal
        open={Boolean(resultItem)}
        onClose={() => setResultItem(null)}
        orderId={order.id}
        item={resultItem}
        onSuccess={(item) => setBanner(`Saved result for ${item.diagnosticTest.name}.`)}
      />

      <ReportFormModal
        open={isCreateReportOpen}
        onClose={() => setIsCreateReportOpen(false)}
        testOrderId={order.id}
        onSuccess={(r) => setBanner(`Draft report ${r.reportNumber} created.`)}
      />
    </div>
  );
}

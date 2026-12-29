import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, CreditCard, Plus, Receipt, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AddInvoiceItemModal } from '@/components/billing/AddInvoiceItemModal';
import { ReceiptModal } from '@/components/billing/ReceiptModal';
import { RecordPaymentModal } from '@/components/billing/RecordPaymentModal';
import { RequestRefundModal } from '@/components/billing/RequestRefundModal';
import { ReviewRefundModal } from '@/components/billing/ReviewRefundModal';
import { VoidInvoiceModal } from '@/components/billing/VoidInvoiceModal';
import { ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import {
  INVOICE_ITEM_TYPE_LABELS,
  INVOICE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  type RefundSummaryRecord,
} from '@/types/billing.types';

export function InvoiceDetailPage() {
  const { invoiceId = '' } = useParams<{ invoiceId: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const isStaff = user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';
  const isAdmin = user?.role === 'ADMIN';

  const backPath =
    user?.role === 'PATIENT'
      ? '/patient/billing'
      : user?.role === 'ADMIN'
        ? '/admin/billing'
        : '/receptionist/billing';

  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const [isVoidOpen, setIsVoidOpen] = useState(false);
  const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null);
  const [reviewingRefund, setReviewingRefund] = useState<RefundSummaryRecord | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const invoiceQuery = useQuery({
    queryKey: ['billing-invoice', invoiceId],
    queryFn: () => billingService.getInvoiceById(invoiceId),
    enabled: Boolean(invoiceId),
  });

  const issueMutation = useMutation({
    mutationFn: () => billingService.updateInvoiceStatus(invoiceId, { status: 'ISSUED' }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-invoice', invoiceId] });
      void queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
      setBanner(`Invoice ${updated.invoiceNumber} issued.`);
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  if (invoiceQuery.isLoading) {
    return <LoadingState message="Loading invoice details..." />;
  }

  if (invoiceQuery.isError || !invoiceQuery.data) {
    return (
      <ErrorState
        title="Unable to load invoice"
        message={getApiErrorMessage(invoiceQuery.error)}
        onRetry={() => void invoiceQuery.refetch()}
      />
    );
  }

  const invoice = invoiceQuery.data;
  const canPay =
    (invoice.status === 'ISSUED' || invoice.status === 'PARTIALLY_PAID') &&
    Number(invoice.balanceDue) > 0;
  const canModifyItems = isStaff && (invoice.status === 'DRAFT' || invoice.status === 'ISSUED');
  const canRefund = isStaff && invoice.payments.some((p) => p.status === 'SUCCEEDED');
  const canVoid = isStaff && (invoice.status === 'DRAFT' || invoice.status === 'ISSUED');

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to billing
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{invoice.invoiceNumber}</h1>
            <Badge
              tone={
                invoice.status === 'PAID'
                  ? 'emerald'
                  : invoice.status === 'VOID' || invoice.status === 'REFUNDED'
                    ? 'rose'
                    : 'sky'
              }
            >
              {INVOICE_STATUS_LABELS[invoice.status]}
            </Badge>
          </div>
          <p className="text-sm text-slate-500">
            {invoice.patient.firstName} {invoice.patient.lastName} ({invoice.patient.patientCode}) ·{' '}
            {invoice.branch.name}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isStaff && invoice.status === 'DRAFT' && (
            <Button
              variant="outline"
              isLoading={issueMutation.isPending}
              leftIcon={<Send className="h-4 w-4" />}
              onClick={() => issueMutation.mutate()}
            >
              Issue
            </Button>
          )}
          {canModifyItems && (
            <Button
              variant="outline"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setIsAddItemOpen(true)}
            >
              Add item
            </Button>
          )}
          {canPay && (
            <Button leftIcon={<CreditCard className="h-4 w-4" />} onClick={() => setIsPayOpen(true)}>
              Record payment
            </Button>
          )}
          {canRefund && (
            <Button
              variant="outline"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => setIsRefundOpen(true)}
            >
              Request refund
            </Button>
          )}
          {canVoid && (
            <Button
              variant="danger"
              leftIcon={<Ban className="h-4 w-4" />}
              onClick={() => setIsVoidOpen(true)}
            >
              Void
            </Button>
          )}
        </div>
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

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Amount</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {invoice.currency} {invoice.totalAmount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Paid</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {invoice.currency} {invoice.paidAmount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Refunded</p>
            <p className="mt-1 text-xl font-bold text-amber-700">
              {invoice.currency} {invoice.refundedAmount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Outstanding Balance</p>
            <p className="mt-1 text-xl font-bold text-teal-800">
              {invoice.currency} {invoice.balanceDue}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title={`Invoice Items (${invoice.items.length})`} />
        <CardContent>
          <DataTable
            data={invoice.items}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'description',
                header: 'Description',
                render: (row) => (
                  <div>
                    <p className="font-semibold text-slate-900">{row.description}</p>
                    <p className="text-xs text-slate-500">{INVOICE_ITEM_TYPE_LABELS[row.itemType]}</p>
                  </div>
                ),
              },
              { key: 'qty', header: 'Qty', render: (row) => <span>{row.quantity}</span> },
              {
                key: 'unitPrice',
                header: 'Unit Price',
                render: (row) => <span>{invoice.currency} {row.unitPrice}</span>,
              },
              {
                key: 'lineTotal',
                header: 'Line Total',
                render: (row) => (
                  <span className="font-semibold text-slate-900">
                    {invoice.currency} {row.lineTotal}
                  </span>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={`Payments (${invoice.payments.length})`} />
        <CardContent>
          {invoice.payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payments recorded for this invoice yet.</p>
          ) : (
            <DataTable
              data={invoice.payments}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'paymentNumber',
                  header: 'Payment #',
                  render: (row) => <span className="font-semibold text-slate-900">{row.paymentNumber}</span>,
                },
                {
                  key: 'method',
                  header: 'Method',
                  render: (row) => <Badge tone="neutral">{PAYMENT_METHOD_LABELS[row.method]}</Badge>,
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  render: (row) => <span className="font-semibold">{invoice.currency} {row.amount}</span>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <Badge tone={row.status === 'SUCCEEDED' ? 'emerald' : row.status === 'FAILED' ? 'rose' : 'amber'}>
                      {PAYMENT_STATUS_LABELS[row.status]}
                    </Badge>
                  ),
                },
                {
                  key: 'receipt',
                  header: 'Receipt',
                  render: (row) => (
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Receipt className="h-3.5 w-3.5" />}
                      onClick={() => setReceiptPaymentId(row.id)}
                    >
                      Receipt
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      {isStaff && (
        <Card>
          <CardHeader title={`Refunds (${invoice.refunds.length})`} />
          <CardContent>
            {invoice.refunds.length === 0 ? (
              <p className="text-sm text-slate-500">No refunds requested for this invoice.</p>
            ) : (
              <DataTable
                data={invoice.refunds}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: 'refundNumber',
                    header: 'Refund #',
                    render: (row) => <span className="font-semibold text-slate-900">{row.refundNumber}</span>,
                  },
                  {
                    key: 'amount',
                    header: 'Amount',
                    render: (row) => <span className="font-semibold">{invoice.currency} {row.amount}</span>,
                  },
                  {
                    key: 'reason',
                    header: 'Reason',
                    render: (row) => <span className="text-xs text-slate-700">{row.reason}</span>,
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (row) => (
                      <Badge tone={row.status === 'PROCESSED' || row.status === 'APPROVED' ? 'emerald' : row.status === 'REJECTED' ? 'rose' : 'amber'}>
                        {REFUND_STATUS_LABELS[row.status]}
                      </Badge>
                    ),
                  },
                  {
                    key: 'actions',
                    header: 'Actions',
                    render: (row) =>
                      isAdmin && row.status === 'REQUESTED' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                          onClick={() => setReviewingRefund(row)}
                        >
                          Review
                        </Button>
                      ) : null,
                  },
                ]}
              />
            )}
          </CardContent>
        </Card>
      )}

      <AddInvoiceItemModal
        open={isAddItemOpen}
        invoiceId={invoice.id}
        onClose={() => setIsAddItemOpen(false)}
        onSuccess={() => setBanner('Invoice item added.')}
      />

      <RecordPaymentModal
        open={isPayOpen}
        invoice={invoice}
        onClose={() => setIsPayOpen(false)}
        onSuccess={(p) =>
          setBanner(
            p.status === 'SUCCEEDED'
              ? `Payment ${p.paymentNumber} succeeded.`
              : `Payment ${p.paymentNumber} recorded (${p.status}).`,
          )
        }
      />

      <RequestRefundModal
        open={isRefundOpen}
        invoice={invoice}
        onClose={() => setIsRefundOpen(false)}
        onSuccess={(r) => setBanner(`Refund request ${r.refundNumber} submitted.`)}
      />

      <VoidInvoiceModal
        open={isVoidOpen}
        invoice={invoice}
        onClose={() => setIsVoidOpen(false)}
        onSuccess={(inv) => setBanner(`Invoice ${inv.invoiceNumber} voided.`)}
      />

      <ReceiptModal
        open={Boolean(receiptPaymentId)}
        paymentId={receiptPaymentId}
        onClose={() => setReceiptPaymentId(null)}
      />

      <ReviewRefundModal
        open={Boolean(reviewingRefund)}
        refund={reviewingRefund}
        onClose={() => setReviewingRefund(null)}
        onSuccess={(r) => setBanner(`Refund ${r.refundNumber} updated to ${r.status}.`)}
      />
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { CreditCard, Eye, Plus, Receipt, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreateInvoiceModal } from '@/components/billing/CreateInvoiceModal';
import { ReceiptModal } from '@/components/billing/ReceiptModal';
import { RecordPaymentModal } from '@/components/billing/RecordPaymentModal';
import { ReviewRefundModal } from '@/components/billing/ReviewRefundModal';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import { branchesService } from '@/services/branches.service';
import {
  INVOICE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  type InvoiceRecord,
  type InvoiceStatus,
  type PaymentMethod,
  type PaymentStatus,
  type RefundRecord,
  type RefundStatus,
} from '@/types/billing.types';

type BillingTab = 'invoices' | 'payments' | 'refunds';

function invoiceStatusTone(status: InvoiceStatus) {
  switch (status) {
    case 'PAID':
      return 'emerald' as const;
    case 'PARTIALLY_PAID':
    case 'ISSUED':
      return 'sky' as const;
    case 'DRAFT':
      return 'amber' as const;
    case 'VOID':
    case 'REFUNDED':
    case 'PARTIALLY_REFUNDED':
      return 'rose' as const;
  }
}

export function BillingPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';
  const isAdmin = user?.role === 'ADMIN';

  const basePath =
    user?.role === 'PATIENT'
      ? '/patient/billing'
      : user?.role === 'ADMIN'
        ? '/admin/billing'
        : '/receptionist/billing';

  const [activeTab, setActiveTab] = useState<BillingTab>('invoices');
  const [branchId, setBranchId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | ''>('');
  const [refundStatus, setRefundStatus] = useState<RefundStatus | ''>('');
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<InvoiceRecord | null>(null);
  const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null);
  const [reviewingRefund, setReviewingRefund] = useState<RefundRecord | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
  });

  const branchOptions = useMemo(() => {
    const all = branchesQuery.data ?? [];
    if (user?.role === 'RECEPTIONIST' && user.branches.length > 0) {
      const allowed = new Set(user.branches.map((b) => b.branchId));
      return all.filter((b) => allowed.has(b.id));
    }
    return all;
  }, [branchesQuery.data, user]);

  const invoicesQuery = useQuery({
    queryKey: ['billing-invoices', { branchId, appliedSearch, invoiceStatus, page }],
    queryFn: () =>
      billingService.listInvoices({
        ...(branchId ? { branchId } : {}),
        ...(appliedSearch ? { search: appliedSearch } : {}),
        ...(invoiceStatus ? { status: invoiceStatus } : {}),
        page,
        limit: 10,
      }),
    enabled: activeTab === 'invoices',
  });

  const paymentsQuery = useQuery({
    queryKey: ['billing-payments', { branchId, paymentMethod, paymentStatus, page }],
    queryFn: () =>
      billingService.listPayments({
        ...(branchId ? { branchId } : {}),
        ...(paymentMethod ? { method: paymentMethod } : {}),
        ...(paymentStatus ? { status: paymentStatus } : {}),
        page,
        limit: 10,
      }),
    enabled: activeTab === 'payments',
  });

  const refundsQuery = useQuery({
    queryKey: ['billing-refunds', { branchId, refundStatus, page }],
    queryFn: () =>
      billingService.listRefunds({
        ...(branchId ? { branchId } : {}),
        ...(refundStatus ? { status: refundStatus } : {}),
        page,
        limit: 10,
      }),
    enabled: isStaff && activeTab === 'refunds',
  });

  const handleTabChange = (tab: BillingTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Billing &amp; Payments</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage invoices, partial payments, official receipts, and refund approvals.
          </p>
        </div>

        {isStaff && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setIsCreateOpen(true)}>
            New invoice
          </Button>
        )}
      </div>

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => handleTabChange('invoices')}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            activeTab === 'invoices'
              ? 'bg-teal-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Invoices
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('payments')}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            activeTab === 'payments'
              ? 'bg-teal-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Payments
        </button>
        {isStaff && (
          <button
            type="button"
            onClick={() => handleTabChange('refunds')}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              activeTab === 'refunds'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Refunds
          </button>
        )}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {isStaff && (
              <select
                aria-label="Filter by branch"
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">All branches</option>
                {branchOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            )}

            {activeTab === 'invoices' && (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setAppliedSearch(searchInput.trim());
                    setPage(1);
                  }}
                  className="relative"
                >
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    aria-label="Search invoices"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Invoice # or patient..."
                    className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900"
                  />
                </form>

                <select
                  aria-label="Filter by invoice status"
                  value={invoiceStatus}
                  onChange={(e) => {
                    setInvoiceStatus(e.target.value as InvoiceStatus | '');
                    setPage(1);
                  }}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">All statuses</option>
                  {Object.entries(INVOICE_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </>
            )}

            {activeTab === 'payments' && (
              <>
                <select
                  aria-label="Filter by payment method"
                  value={paymentMethod}
                  onChange={(e) => {
                    setPaymentMethod(e.target.value as PaymentMethod | '');
                    setPage(1);
                  }}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">All methods</option>
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by payment status"
                  value={paymentStatus}
                  onChange={(e) => {
                    setPaymentStatus(e.target.value as PaymentStatus | '');
                    setPage(1);
                  }}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">All statuses</option>
                  {Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </>
            )}

            {activeTab === 'refunds' && (
              <select
                aria-label="Filter by refund status"
                value={refundStatus}
                onChange={(e) => {
                  setRefundStatus(e.target.value as RefundStatus | '');
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">All statuses</option>
                {Object.entries(REFUND_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </CardContent>
      </Card>

      {activeTab === 'invoices' && (
        <>
          {invoicesQuery.isLoading ? (
            <LoadingState message="Loading invoices..." />
          ) : invoicesQuery.isError ? (
            <ErrorState
              title="Unable to load invoices"
              message={getApiErrorMessage(invoicesQuery.error)}
              onRetry={() => void invoicesQuery.refetch()}
            />
          ) : (invoicesQuery.data?.data ?? []).length === 0 ? (
            <EmptyState
              icon={<Receipt className="h-6 w-6" />}
              title="No invoices found"
              description="No invoices match your current filters."
              action={
                isStaff ? (
                  <Button onClick={() => setIsCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                    New invoice
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Card>
              <CardHeader title={`Invoices (${invoicesQuery.data?.meta?.total ?? 0})`} />
              <CardContent className="space-y-4">
                <DataTable
                  data={invoicesQuery.data?.data ?? []}
                  rowKey={(row) => row.id}
                  columns={[
                    {
                      key: 'invoice',
                      header: 'Invoice',
                      render: (row) => (
                        <div>
                          <p className="font-semibold text-slate-900">{row.invoiceNumber}</p>
                          <p className="text-xs text-slate-500">
                            {row.branch.name} ({row.branch.code})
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
                            {row.patient.firstName} {row.patient.lastName}
                          </p>
                          <p className="text-xs text-slate-500">{row.patient.patientCode}</p>
                        </div>
                      ),
                    },
                    {
                      key: 'amounts',
                      header: 'Total / Balance',
                      render: (row) => (
                        <div className="text-xs">
                          <p className="font-semibold text-slate-900">
                            {row.currency} {row.totalAmount}
                          </p>
                          <p className="text-slate-500">
                            Due: {row.currency} {row.balanceDue}
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row) => (
                        <Badge tone={invoiceStatusTone(row.status)}>
                          {INVOICE_STATUS_LABELS[row.status]}
                        </Badge>
                      ),
                    },
                    {
                      key: 'actions',
                      header: 'Actions',
                      render: (row) => {
                        const canPay =
                          (row.status === 'ISSUED' || row.status === 'PARTIALLY_PAID') &&
                          Number(row.balanceDue) > 0;
                        return (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              to={`${basePath}/${row.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Link>
                            {canPay && (
                              <Button
                                size="sm"
                                leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                                onClick={() => setPayingInvoice(row)}
                              >
                                Pay
                              </Button>
                            )}
                          </div>
                        );
                      },
                    },
                  ]}
                />

                {(invoicesQuery.data?.meta?.totalPages ?? 1) > 1 && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-600">
                    <span>
                      Page {page} of {invoicesQuery.data?.meta?.totalPages}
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
                        disabled={page >= (invoicesQuery.data?.meta?.totalPages ?? 1)}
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
        </>
      )}

      {activeTab === 'payments' && (
        <>
          {paymentsQuery.isLoading ? (
            <LoadingState message="Loading payments..." />
          ) : paymentsQuery.isError ? (
            <ErrorState
              title="Unable to load payments"
              message={getApiErrorMessage(paymentsQuery.error)}
              onRetry={() => void paymentsQuery.refetch()}
            />
          ) : (paymentsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-6 w-6" />}
              title="No payments found"
              description="No recorded payments match your current filters."
            />
          ) : (
            <Card>
              <CardHeader title={`Payments (${paymentsQuery.data?.meta?.total ?? 0})`} />
              <CardContent>
                <DataTable
                  data={paymentsQuery.data?.data ?? []}
                  rowKey={(row) => row.id}
                  columns={[
                    {
                      key: 'payment',
                      header: 'Payment #',
                      render: (row) => (
                        <div>
                          <p className="font-semibold text-slate-900">{row.paymentNumber}</p>
                          <p className="text-xs text-slate-500">
                            Invoice {row.invoice.invoiceNumber}
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: 'patient',
                      header: 'Patient',
                      render: (row) => (
                        <span className="text-sm text-slate-800">
                          {row.invoice.patient.firstName} {row.invoice.patient.lastName}
                        </span>
                      ),
                    },
                    {
                      key: 'amount',
                      header: 'Amount',
                      render: (row) => (
                        <span className="font-semibold text-slate-900">
                          {row.invoice.currency} {row.amount}
                        </span>
                      ),
                    },
                    {
                      key: 'method',
                      header: 'Method',
                      render: (row) => (
                        <Badge tone="neutral">{PAYMENT_METHOD_LABELS[row.method]}</Badge>
                      ),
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
                      key: 'actions',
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
              </CardContent>
            </Card>
          )}
        </>
      )}

      {isStaff && activeTab === 'refunds' && (
        <>
          {refundsQuery.isLoading ? (
            <LoadingState message="Loading refunds..." />
          ) : refundsQuery.isError ? (
            <ErrorState
              title="Unable to load refunds"
              message={getApiErrorMessage(refundsQuery.error)}
              onRetry={() => void refundsQuery.refetch()}
            />
          ) : (refundsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState
              icon={<RotateCcw className="h-6 w-6" />}
              title="No refunds found"
              description="No refund requests match your current filters."
            />
          ) : (
            <Card>
              <CardHeader title={`Refund Requests (${refundsQuery.data?.meta?.total ?? 0})`} />
              <CardContent>
                <DataTable
                  data={refundsQuery.data?.data ?? []}
                  rowKey={(row) => row.id}
                  columns={[
                    {
                      key: 'refund',
                      header: 'Refund #',
                      render: (row) => (
                        <div>
                          <p className="font-semibold text-slate-900">{row.refundNumber}</p>
                          <p className="text-xs text-slate-500">
                            Invoice {row.invoice.invoiceNumber}
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: 'amount',
                      header: 'Amount',
                      render: (row) => (
                        <span className="font-semibold text-slate-900">
                          {row.invoice.currency} {row.amount}
                        </span>
                      ),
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
                        <Badge
                          tone={
                            row.status === 'PROCESSED' || row.status === 'APPROVED'
                              ? 'emerald'
                              : row.status === 'REJECTED'
                                ? 'rose'
                                : 'amber'
                          }
                        >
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
              </CardContent>
            </Card>
          )}
        </>
      )}

      <CreateInvoiceModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={(created) => setBanner(`Invoice ${created.invoiceNumber} created.`)}
      />

      <RecordPaymentModal
        open={Boolean(payingInvoice)}
        invoice={payingInvoice}
        onClose={() => setPayingInvoice(null)}
        onSuccess={(payment) =>
          setBanner(
            payment.status === 'SUCCEEDED'
              ? `Payment ${payment.paymentNumber} succeeded (${payment.invoice.currency} ${payment.amount}).`
              : `Payment ${payment.paymentNumber} recorded with status ${payment.status}.`,
          )
        }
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
        onSuccess={(updated) =>
          setBanner(`Refund ${updated.refundNumber} updated to ${updated.status}.`)
        }
      />
    </div>
  );
}

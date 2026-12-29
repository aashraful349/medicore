import { useQuery } from '@tanstack/react-query';
import { ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import { PAYMENT_METHOD_LABELS } from '@/types/billing.types';

export interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  paymentId: string | null;
}

export function ReceiptModal({ open, onClose, paymentId }: ReceiptModalProps) {
  const receiptQuery = useQuery({
    queryKey: ['payment-receipt', paymentId],
    queryFn: () => billingService.getReceipt(paymentId!),
    enabled: open && Boolean(paymentId),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Payment Receipt"
      description="Official payment confirmation record."
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      {receiptQuery.isLoading ? (
        <LoadingState message="Loading receipt..." />
      ) : receiptQuery.isError || !receiptQuery.data ? (
        <ErrorState
          title="Unable to load receipt"
          message={getApiErrorMessage(receiptQuery.error)}
          onRetry={() => void receiptQuery.refetch()}
        />
      ) : (
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <p className="text-xs text-slate-500">Receipt Number</p>
              <p className="text-base font-bold text-slate-900">{receiptQuery.data.receiptNumber}</p>
            </div>
            <Badge tone="emerald">{receiptQuery.data.status}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500">Patient</p>
              <p className="font-medium text-slate-900">{receiptQuery.data.patient.fullName}</p>
              <p className="text-xs text-slate-500">{receiptQuery.data.patient.patientCode}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Branch</p>
              <p className="font-medium text-slate-900">{receiptQuery.data.branch.name}</p>
              <p className="text-xs text-slate-500">{receiptQuery.data.branch.code}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Payment #</p>
              <p className="font-medium text-slate-900">{receiptQuery.data.paymentNumber}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Method</p>
              <p className="font-medium text-slate-900">
                {PAYMENT_METHOD_LABELS[receiptQuery.data.method]}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Paid At</p>
              <p className="font-medium text-slate-900">
                {new Date(receiptQuery.data.paidAt).toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reference</p>
              <p className="font-medium text-slate-900">
                {receiptQuery.data.transactionReference ?? '—'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-lg bg-slate-50 p-3.5">
            <div className="flex justify-between">
              <span className="text-slate-600">Invoice ({receiptQuery.data.invoice.invoiceNumber})</span>
              <span className="font-medium text-slate-900">
                {receiptQuery.data.currency} {receiptQuery.data.invoice.totalAmount}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Amount Paid (this receipt)</span>
              <span className="font-bold text-emerald-700">
                {receiptQuery.data.currency} {receiptQuery.data.amountPaid}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5">
              <span className="text-slate-600">Remaining Balance</span>
              <span className="font-semibold text-slate-900">
                {receiptQuery.data.currency} {receiptQuery.data.invoice.outstandingBalance}
              </span>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

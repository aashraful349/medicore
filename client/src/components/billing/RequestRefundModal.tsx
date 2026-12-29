import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { requestRefundFormSchema, type RequestRefundFormValues } from '@/schemas/billing.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import type { InvoiceRecord, RefundRecord } from '@/types/billing.types';

export interface RequestRefundModalProps {
  open: boolean;
  onClose: () => void;
  invoice: InvoiceRecord | null;
  onSuccess?: (refund: RefundRecord) => void;
}

export function RequestRefundModal({
  open,
  onClose,
  invoice,
  onSuccess,
}: RequestRefundModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const succeededPayments = (invoice?.payments ?? []).filter((p) => p.status === 'SUCCEEDED');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RequestRefundFormValues>({
    resolver: zodResolver(requestRefundFormSchema),
    defaultValues: {
      paymentId: '',
      amount: '',
      reason: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      paymentId: succeededPayments[0]?.id ?? '',
      amount: succeededPayments[0]?.amount ?? '',
      reason: '',
    });
  }, [open, invoice, reset]);

  const mutation = useMutation({
    mutationFn: (values: RequestRefundFormValues) =>
      billingService.requestRefund(invoice!.id, {
        paymentId: values.paymentId,
        amount: values.amount,
        reason: values.reason,
      }),
    onSuccess: (refund) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-refunds'] });
      void queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
      if (invoice) {
        void queryClient.invalidateQueries({ queryKey: ['billing-invoice', invoice.id] });
      }
      onSuccess?.(refund);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  if (!invoice) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Request Refund · ${invoice.invoiceNumber}`}
      description="Submit a refund request against a completed payment for admin approval."
    >
      <form
        onSubmit={handleSubmit((v) => {
          setServerError(null);
          mutation.mutate(v);
        })}
        className="space-y-4"
      >
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            {serverError}
          </div>
        )}

        <FormSelect
          label="Original Payment"
          error={errors.paymentId?.message}
          options={succeededPayments.map((p) => ({
            value: p.id,
            label: `${p.paymentNumber} · ${p.currency} ${p.amount} (${p.method})`,
          }))}
          {...register('paymentId')}
        />

        <FormInput
          label={`Refund Amount (${invoice.currency})`}
          placeholder="0.00"
          error={errors.amount?.message}
          {...register('amount')}
        />

        <FormInput
          label="Reason"
          placeholder="e.g. Cancelled diagnostic test"
          error={errors.reason?.message}
          {...register('reason')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={succeededPayments.length === 0}
            isLoading={isSubmitting || mutation.isPending}
          >
            Submit request
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

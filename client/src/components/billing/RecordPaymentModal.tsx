import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { recordPaymentFormSchema, type RecordPaymentFormValues } from '@/schemas/billing.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import {
  PAYMENT_METHOD_LABELS,
  type InvoiceRecord,
  type PaymentRecord,
} from '@/types/billing.types';

export interface RecordPaymentModalProps {
  open: boolean;
  onClose: () => void;
  invoice: InvoiceRecord | null;
  onSuccess?: (payment: PaymentRecord) => void;
}

export function RecordPaymentModal({
  open,
  onClose,
  invoice,
  onSuccess,
}: RecordPaymentModalProps) {
  const { user } = useAuth();
  const isPatient = user?.role === 'PATIENT';
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RecordPaymentFormValues>({
    resolver: zodResolver(recordPaymentFormSchema),
    defaultValues: {
      amount: '',
      method: isPatient ? 'ONLINE' : 'CASH',
      idempotencyKey: '',
      transactionReference: '',
      notes: '',
      simulateFailure: false,
    },
  });

  useEffect(() => {
    if (!open || !invoice) return;
    setServerError(null);
    reset({
      amount: invoice.balanceDue,
      method: isPatient ? 'ONLINE' : 'CASH',
      idempotencyKey: '',
      transactionReference: '',
      notes: '',
      simulateFailure: false,
    });
  }, [open, invoice, isPatient, reset]);

  const selectedMethod = watch('method');

  const mutation = useMutation({
    mutationFn: (values: RecordPaymentFormValues) =>
      billingService.recordPayment(invoice!.id, {
        amount: values.amount,
        method: values.method,
        ...(values.idempotencyKey ? { idempotencyKey: values.idempotencyKey } : {}),
        ...(values.transactionReference
          ? { transactionReference: values.transactionReference }
          : {}),
        ...(values.notes ? { notes: values.notes } : {}),
        ...(values.simulateFailure ? { simulateFailure: true } : {}),
      }),
    onSuccess: (payment) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['billing-payments'] });
      if (invoice) {
        void queryClient.invalidateQueries({ queryKey: ['billing-invoice', invoice.id] });
      }
      onSuccess?.(payment);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  if (!invoice) return null;

  const methodOptions = isPatient
    ? [
        { value: 'ONLINE', label: PAYMENT_METHOD_LABELS.ONLINE },
        { value: 'CARD', label: PAYMENT_METHOD_LABELS.CARD },
        { value: 'MOBILE_MONEY', label: PAYMENT_METHOD_LABELS.MOBILE_MONEY },
      ]
    : Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Record Payment · ${invoice.invoiceNumber}`}
      description={`Outstanding balance: ${invoice.currency} ${invoice.balanceDue}`}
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label={`Amount (${invoice.currency})`}
            placeholder="0.00"
            error={errors.amount?.message}
            hint="Partial payments are supported."
            {...register('amount')}
          />
          <FormSelect
            label="Payment Method"
            error={errors.method?.message}
            options={methodOptions}
            {...register('method')}
          />
        </div>

        <FormInput
          label="Idempotency Key (Optional)"
          placeholder="e.g. pay-inv1-attempt1"
          error={errors.idempotencyKey?.message}
          hint="Prevents duplicate charges on retried requests."
          {...register('idempotencyKey')}
        />

        <FormInput
          label="Transaction Reference (Optional)"
          placeholder="External reference or receipt number"
          error={errors.transactionReference?.message}
          {...register('transactionReference')}
        />

        <FormInput
          label="Notes (Optional)"
          placeholder="Payment remarks"
          error={errors.notes?.message}
          {...register('notes')}
        />

        {selectedMethod === 'ONLINE' && (
          <label className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
              {...register('simulateFailure')}
            />
            Simulate gateway failure (development testing only)
          </label>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Submit payment
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

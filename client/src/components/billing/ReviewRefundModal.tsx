import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { reviewRefundFormSchema, type ReviewRefundFormValues } from '@/schemas/billing.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import type { RefundRecord, RefundSummaryRecord } from '@/types/billing.types';

export interface ReviewRefundModalProps {
  open: boolean;
  onClose: () => void;
  refund: Pick<RefundSummaryRecord, 'id' | 'refundNumber' | 'amount' | 'currency' | 'reason' | 'invoiceId'> | null;
  onSuccess?: (refund: RefundRecord) => void;
}

export function ReviewRefundModal({ open, onClose, refund, onSuccess }: ReviewRefundModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReviewRefundFormValues>({
    resolver: zodResolver(reviewRefundFormSchema),
    defaultValues: { decision: 'APPROVED', rejectedReason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ decision: 'APPROVED', rejectedReason: '' });
  }, [open, reset]);

  const decision = watch('decision');

  const mutation = useMutation({
    mutationFn: (values: ReviewRefundFormValues) =>
      billingService.reviewRefund(refund!.id, {
        decision: values.decision,
        ...(values.decision === 'REJECTED' && values.rejectedReason
          ? { rejectedReason: values.rejectedReason }
          : {}),
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-refunds'] });
      void queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['billing-invoice', updated.invoiceId] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  if (!refund) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Review Refund · ${refund.refundNumber}`}
      description={`Amount: ${refund.currency} ${refund.amount} — ${refund.reason}`}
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
          label="Decision"
          error={errors.decision?.message}
          options={[
            { label: 'Approve & Process Refund', value: 'APPROVED' },
            { label: 'Reject Refund', value: 'REJECTED' },
          ]}
          {...register('decision')}
        />

        {decision === 'REJECTED' && (
          <FormInput
            label="Rejection Reason"
            placeholder="Explain why this refund request was rejected"
            error={errors.rejectedReason?.message}
            {...register('rejectedReason')}
          />
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Submit decision
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

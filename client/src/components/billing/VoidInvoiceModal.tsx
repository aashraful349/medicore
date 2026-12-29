import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { voidInvoiceFormSchema, type VoidInvoiceFormValues } from '@/schemas/billing.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import type { InvoiceRecord } from '@/types/billing.types';

export interface VoidInvoiceModalProps {
  open: boolean;
  onClose: () => void;
  invoice: InvoiceRecord | null;
  onSuccess?: (invoice: InvoiceRecord) => void;
}

export function VoidInvoiceModal({ open, onClose, invoice, onSuccess }: VoidInvoiceModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VoidInvoiceFormValues>({
    resolver: zodResolver(voidInvoiceFormSchema),
    defaultValues: { voidReason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ voidReason: '' });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values: VoidInvoiceFormValues) =>
      billingService.updateInvoiceStatus(invoice!.id, {
        status: 'VOID',
        voidReason: values.voidReason,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['billing-invoice', updated.id] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  if (!invoice) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Void Invoice · ${invoice.invoiceNumber}`}
      description="Voiding marks this invoice permanently inactive. Please record a reason."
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

        <FormInput
          label="Void Reason"
          placeholder="e.g. Duplicate billing entry"
          error={errors.voidReason?.message}
          {...register('voidReason')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" isLoading={isSubmitting || mutation.isPending}>
            Void invoice
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

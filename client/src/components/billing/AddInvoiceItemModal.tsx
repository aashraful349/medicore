import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { invoiceItemFormSchema, type InvoiceItemFormValues } from '@/schemas/billing.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import { INVOICE_ITEM_TYPE_LABELS, type InvoiceRecord } from '@/types/billing.types';

export interface AddInvoiceItemModalProps {
  open: boolean;
  onClose: () => void;
  invoiceId: string;
  onSuccess?: (invoice: InvoiceRecord) => void;
}

export function AddInvoiceItemModal({
  open,
  onClose,
  invoiceId,
  onSuccess,
}: AddInvoiceItemModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceItemFormValues>({
    resolver: zodResolver(invoiceItemFormSchema),
    defaultValues: {
      itemType: 'SERVICE_FEE',
      description: '',
      quantity: 1,
      unitPrice: '0.00',
      discountAmount: '0.00',
      taxAmount: '0.00',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      itemType: 'SERVICE_FEE',
      description: '',
      quantity: 1,
      unitPrice: '0.00',
      discountAmount: '0.00',
      taxAmount: '0.00',
    });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values: InvoiceItemFormValues) =>
      billingService.addInvoiceItem(invoiceId, values),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-invoice', invoiceId] });
      void queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add Invoice Item"
      description="Add an additional charge line to this invoice."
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
          label="Item Type"
          error={errors.itemType?.message}
          options={Object.entries(INVOICE_ITEM_TYPE_LABELS).map(([value, label]) => ({
            value,
            label,
          }))}
          {...register('itemType')}
        />

        <FormInput
          label="Description"
          placeholder="e.g. Lab Panel Fee"
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <FormInput
            label="Quantity"
            type="number"
            min={1}
            error={errors.quantity?.message}
            {...register('quantity')}
          />
          <FormInput
            label="Unit Price"
            placeholder="50.00"
            error={errors.unitPrice?.message}
            {...register('unitPrice')}
          />
          <FormInput
            label="Discount"
            placeholder="0.00"
            error={errors.discountAmount?.message}
            {...register('discountAmount')}
          />
          <FormInput
            label="Tax"
            placeholder="0.00"
            error={errors.taxAmount?.message}
            {...register('taxAmount')}
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Add item
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

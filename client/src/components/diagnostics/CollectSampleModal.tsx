import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { collectSampleSchema, type CollectSampleFormValues } from '@/schemas/diagnostic.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { diagnosticsService } from '@/services/diagnostics.service';
import type { TestOrderItemRecord, TestSampleRecord } from '@/types/diagnostic.types';

export interface CollectSampleModalProps {
  open: boolean;
  onClose: () => void;
  orderId: string;
  items: TestOrderItemRecord[];
  onSuccess?: (sample: TestSampleRecord) => void;
}

export function CollectSampleModal({
  open,
  onClose,
  orderId,
  items,
  onSuccess,
}: CollectSampleModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CollectSampleFormValues>({
    resolver: zodResolver(collectSampleSchema),
    defaultValues: {
      testOrderItemId: '',
      sampleType: items[0]?.diagnosticTest.sampleType ?? 'BLOOD',
      storageLocation: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      testOrderItemId: items[0]?.id ?? '',
      sampleType: items[0]?.diagnosticTest.sampleType ?? 'BLOOD',
      storageLocation: '',
      notes: '',
    });
  }, [open, items, reset]);

  const mutation = useMutation({
    mutationFn: (values: CollectSampleFormValues) =>
      diagnosticsService.collectSample(orderId, {
        ...(values.testOrderItemId ? { testOrderItemId: values.testOrderItemId } : {}),
        sampleType: values.sampleType,
        ...(values.storageLocation ? { storageLocation: values.storageLocation } : {}),
        ...(values.notes ? { notes: values.notes } : {}),
      }),
    onSuccess: (sample) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-order', orderId] });
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-orders'] });
      onSuccess?.(sample);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Collect Specimen Sample"
      description="Record sample collection and barcode assignment."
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
          label="Order Item (Optional)"
          error={errors.testOrderItemId?.message}
          options={[
            { label: 'General order sample', value: '' },
            ...items.map((item) => ({
              label: `${item.diagnosticTest.name} (${item.diagnosticTest.code})`,
              value: item.id,
            })),
          ]}
          {...register('testOrderItemId')}
        />

        <FormSelect
          label="Sample Type"
          error={errors.sampleType?.message}
          options={[
            { label: 'Blood', value: 'BLOOD' },
            { label: 'Urine', value: 'URINE' },
            { label: 'Stool', value: 'STOOL' },
            { label: 'Saliva', value: 'SALIVA' },
            { label: 'Swab', value: 'SWAB' },
            { label: 'Tissue', value: 'TISSUE' },
            { label: 'Imaging', value: 'IMAGING' },
            { label: 'None', value: 'NONE' },
          ]}
          {...register('sampleType')}
        />

        <FormInput
          label="Storage Location (Optional)"
          placeholder="e.g. Rack A-12"
          error={errors.storageLocation?.message}
          {...register('storageLocation')}
        />

        <FormInput
          label="Notes (Optional)"
          placeholder="Collection conditions"
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Record sample
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

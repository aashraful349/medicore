import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { enterTestResultSchema, type EnterTestResultFormValues } from '@/schemas/diagnostic.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { diagnosticsService } from '@/services/diagnostics.service';
import type { TestOrderItemRecord } from '@/types/diagnostic.types';

export interface EnterResultModalProps {
  open: boolean;
  onClose: () => void;
  orderId: string;
  item: TestOrderItemRecord | null;
  onSuccess?: (item: TestOrderItemRecord) => void;
}

export function EnterResultModal({
  open,
  onClose,
  orderId,
  item,
  onSuccess,
}: EnterResultModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnterTestResultFormValues>({
    resolver: zodResolver(enterTestResultSchema),
    defaultValues: {
      resultValue: '',
      resultUnit: '',
      referenceRange: '',
      abnormalFlag: 'NORMAL',
      technicianNotes: '',
    },
  });

  useEffect(() => {
    if (!open || !item) return;
    setServerError(null);
    reset({
      resultValue: item.resultValue ?? '',
      resultUnit: item.resultUnit ?? '',
      referenceRange: item.referenceRange ?? '',
      abnormalFlag: item.abnormalFlag ?? 'NORMAL',
      technicianNotes: item.technicianNotes ?? '',
    });
  }, [open, item, reset]);

  const mutation = useMutation({
    mutationFn: (values: EnterTestResultFormValues) =>
      diagnosticsService.enterItemResult(orderId, item!.id, {
        resultValue: values.resultValue,
        ...(values.resultUnit ? { resultUnit: values.resultUnit } : {}),
        ...(values.referenceRange ? { referenceRange: values.referenceRange } : {}),
        ...(values.abnormalFlag ? { abnormalFlag: values.abnormalFlag } : {}),
        ...(values.technicianNotes ? { technicianNotes: values.technicianNotes } : {}),
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-order', orderId] });
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-orders'] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  if (!item) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Enter Result · ${item.diagnosticTest.name}`}
      description={`Test code: ${item.diagnosticTest.code}`}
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
            label="Result Value"
            placeholder="e.g. 13.8"
            error={errors.resultValue?.message}
            {...register('resultValue')}
          />
          <FormInput
            label="Unit (Optional)"
            placeholder="e.g. g/dL"
            error={errors.resultUnit?.message}
            {...register('resultUnit')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Reference Range (Optional)"
            placeholder="e.g. 12.0 - 16.0"
            error={errors.referenceRange?.message}
            {...register('referenceRange')}
          />
          <FormSelect
            label="Abnormal Flag"
            error={errors.abnormalFlag?.message}
            options={[
              { label: 'Normal', value: 'NORMAL' },
              { label: 'Low', value: 'LOW' },
              { label: 'High', value: 'HIGH' },
              { label: 'Critical', value: 'CRITICAL' },
              { label: 'Abnormal', value: 'ABNORMAL' },
            ]}
            {...register('abnormalFlag')}
          />
        </div>

        <FormInput
          label="Technician Notes (Optional)"
          placeholder="Method or instrument observations"
          error={errors.technicianNotes?.message}
          {...register('technicianNotes')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Save result
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

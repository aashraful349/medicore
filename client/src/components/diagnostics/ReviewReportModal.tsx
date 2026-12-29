import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { reviewReportSchema, type ReviewReportFormValues } from '@/schemas/diagnostic.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { diagnosticsService } from '@/services/diagnostics.service';
import type { DiagnosticReportRecord } from '@/types/diagnostic.types';

export interface ReviewReportModalProps {
  open: boolean;
  onClose: () => void;
  report: DiagnosticReportRecord | null;
  onSuccess?: (report: DiagnosticReportRecord) => void;
}

export function ReviewReportModal({ open, onClose, report, onSuccess }: ReviewReportModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReviewReportFormValues>({
    resolver: zodResolver(reviewReportSchema),
    defaultValues: {
      decision: 'APPROVED',
      reviewComments: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ decision: 'APPROVED', reviewComments: '' });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values: ReviewReportFormValues) =>
      diagnosticsService.reviewReport(report!.id, {
        decision: values.decision,
        reviewComments: values.reviewComments,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-reports'] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  if (!report) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Review Report · ${report.reportNumber}`}
      description={`${report.testOrder.patient.firstName} ${report.testOrder.patient.lastName} (${report.testOrder.patient.patientCode})`}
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
          label="Review Decision"
          error={errors.decision?.message}
          options={[
            { label: 'Approve Report', value: 'APPROVED' },
            { label: 'Request Revision', value: 'REVISION_REQUESTED' },
            { label: 'Reject Report', value: 'REJECTED' },
          ]}
          {...register('decision')}
        />

        <FormInput
          label="Reviewer Comments"
          placeholder="Document verification findings or required corrections"
          error={errors.reviewComments?.message}
          {...register('reviewComments')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Submit review
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

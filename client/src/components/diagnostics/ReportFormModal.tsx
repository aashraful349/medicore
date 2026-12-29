import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { reportFormSchema, type ReportFormValues } from '@/schemas/diagnostic.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { diagnosticsService } from '@/services/diagnostics.service';
import type { DiagnosticReportRecord } from '@/types/diagnostic.types';

export interface ReportFormModalProps {
  open: boolean;
  onClose: () => void;
  testOrderId?: string;
  report?: DiagnosticReportRecord | null;
  onSuccess?: (report: DiagnosticReportRecord) => void;
}

export function ReportFormModal({
  open,
  onClose,
  testOrderId,
  report,
  onSuccess,
}: ReportFormModalProps) {
  const isEdit = Boolean(report);
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: { summary: '', findings: '', interpretation: '' },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    setSelectedFile(null);
    reset({
      summary: report?.summary ?? '',
      findings: report?.findings ?? '',
      interpretation: report?.interpretation ?? '',
    });
  }, [open, report, reset]);

  const mutation = useMutation({
    mutationFn: async (values: ReportFormValues) => {
      let saved: DiagnosticReportRecord;
      if (isEdit && report) {
        saved = await diagnosticsService.updateReport(report.id, {
          ...(values.summary ? { summary: values.summary } : {}),
          ...(values.findings ? { findings: values.findings } : {}),
          ...(values.interpretation ? { interpretation: values.interpretation } : {}),
        });
      } else {
        saved = await diagnosticsService.createReport({
          testOrderId: testOrderId!,
          ...(values.summary ? { summary: values.summary } : {}),
          ...(values.findings ? { findings: values.findings } : {}),
          ...(values.interpretation ? { interpretation: values.interpretation } : {}),
        });
      }

      if (selectedFile) {
        saved = await diagnosticsService.uploadReportAttachment(saved.id, selectedFile);
      }

      return saved;
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-orders'] });
      if (testOrderId) {
        void queryClient.invalidateQueries({ queryKey: ['diagnostic-order', testOrderId] });
      }
      onSuccess?.(saved);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Draft · ${report?.reportNumber}` : 'Create Diagnostic Report'}
      description="Record clinical summary, findings, interpretation, and optional PDF/image attachment."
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
          label="Summary"
          placeholder="Concise report summary"
          error={errors.summary?.message}
          {...register('summary')}
        />

        <FormInput
          label="Findings"
          placeholder="Detailed laboratory or imaging findings"
          error={errors.findings?.message}
          {...register('findings')}
        />

        <FormInput
          label="Interpretation"
          placeholder="Clinical interpretation"
          error={errors.interpretation?.message}
          {...register('interpretation')}
        />

        <div className="space-y-1.5">
          <label htmlFor="report-attachment" className="block text-sm font-medium text-slate-700">
            Attachment (PDF, PNG, JPEG - Optional)
          </label>
          <input
            id="report-attachment"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-teal-700"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            {isEdit ? 'Save draft' : 'Create report'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

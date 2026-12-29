import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { createTestOrderSchema, type CreateTestOrderFormValues } from '@/schemas/diagnostic.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { diagnosticsService } from '@/services/diagnostics.service';
import { patientsService } from '@/services/patients.service';
import type { TestOrderRecord } from '@/types/diagnostic.types';

export interface CreateOrderModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (order: TestOrderRecord) => void;
}

export function CreateOrderModal({ open, onClose, onSuccess }: CreateOrderModalProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [patientSearch, setPatientSearch] = useState('');

  const defaultBranchId = user?.branches[0]?.branchId ?? '';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTestOrderFormValues>({
    resolver: zodResolver(createTestOrderSchema),
    defaultValues: {
      patientId: '',
      branchId: defaultBranchId,
      priority: 'ROUTINE',
      clinicalIndication: '',
      notes: '',
      diagnosticTestIds: [],
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      patientId: '',
      branchId: defaultBranchId,
      priority: 'ROUTINE',
      clinicalIndication: '',
      notes: '',
      diagnosticTestIds: [],
    });
  }, [open, defaultBranchId, reset]);

  const selectedTestIds = watch('diagnosticTestIds');

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
    enabled: open,
  });

  const branchOptions = useMemo(() => {
    const all = branchesQuery.data ?? [];
    if (user?.role !== 'ADMIN' && (user?.branches.length ?? 0) > 0) {
      const allowed = new Set(user!.branches.map((b) => b.branchId));
      return all.filter((b) => allowed.has(b.id));
    }
    return all;
  }, [branchesQuery.data, user]);

  const patientsQuery = useQuery({
    queryKey: ['patients-diag-picker', patientSearch],
    queryFn: () =>
      patientsService.search({
        ...(patientSearch.trim() ? { search: patientSearch.trim() } : {}),
        limit: 50,
      }),
    enabled: open,
  });

  const testsQuery = useQuery({
    queryKey: ['diagnostic-tests-catalog'],
    queryFn: () => diagnosticsService.listTests({ limit: 100 }),
    enabled: open,
  });

  const toggleTest = (testId: string) => {
    const next = selectedTestIds.includes(testId)
      ? selectedTestIds.filter((id) => id !== testId)
      : [...selectedTestIds, testId];
    setValue('diagnosticTestIds', next, { shouldValidate: true });
  };

  const mutation = useMutation({
    mutationFn: (values: CreateTestOrderFormValues) =>
      diagnosticsService.createOrder({
        patientId: values.patientId,
        branchId: values.branchId,
        ...(user?.doctorId ? { doctorId: user.doctorId } : {}),
        priority: values.priority,
        ...(values.clinicalIndication ? { clinicalIndication: values.clinicalIndication } : {}),
        ...(values.notes ? { notes: values.notes } : {}),
        diagnosticTestIds: values.diagnosticTestIds,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['diagnostic-orders'] });
      onSuccess?.(created);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create Diagnostic Order"
      description="Order one or more laboratory or imaging tests for a patient."
    >
      <form
        onSubmit={handleSubmit((v) => {
          setServerError(null);
          mutation.mutate(v);
        })}
        className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"
      >
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            {serverError}
          </div>
        )}

        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <FormInput
            label="Search Patient"
            placeholder="Filter patients by name, phone, or ID..."
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
          />
          <FormSelect
            label="Patient"
            error={errors.patientId?.message}
            options={[
              { label: 'Select a patient...', value: '' },
              ...(patientsQuery.data?.data ?? []).map((p) => ({
                label: `${p.firstName} ${p.lastName} (${p.patientCode})`,
                value: p.id,
              })),
            ]}
            {...register('patientId')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            label="Branch"
            error={errors.branchId?.message}
            options={[
              { label: 'Select a branch...', value: '' },
              ...branchOptions.map((b) => ({
                label: `${b.name} (${b.code})`,
                value: b.id,
              })),
            ]}
            {...register('branchId')}
          />

          <FormSelect
            label="Priority"
            error={errors.priority?.message}
            options={[
              { label: 'Routine', value: 'ROUTINE' },
              { label: 'Urgent', value: 'URGENT' },
              { label: 'STAT', value: 'STAT' },
            ]}
            {...register('priority')}
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">Diagnostic Tests</label>
          <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2.5">
            {(testsQuery.data?.data ?? []).map((test) => (
              <label
                key={test.id}
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedTestIds.includes(test.id)}
                    onChange={() => toggleTest(test.id)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="font-medium text-slate-800">{test.name}</span>
                  <span className="text-xs text-slate-500">({test.code})</span>
                </span>
                <span className="text-xs font-medium text-slate-600">${test.unitPrice}</span>
              </label>
            ))}
          </div>
          {errors.diagnosticTestIds?.message && (
            <p className="text-xs font-medium text-rose-600">{errors.diagnosticTestIds.message}</p>
          )}
        </div>

        <FormInput
          label="Clinical Indication (Optional)"
          placeholder="Suspected condition or reason for testing"
          error={errors.clinicalIndication?.message}
          {...register('clinicalIndication')}
        />

        <FormInput
          label="Notes (Optional)"
          placeholder="Special handling instructions"
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Create order
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

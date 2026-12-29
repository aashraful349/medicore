import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { createQueueEntrySchema, type CreateQueueEntryFormValues } from '@/schemas/queue.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { doctorsService } from '@/services/doctors.service';
import { patientsService } from '@/services/patients.service';
import { queuesService } from '@/services/queues.service';
import {
  QUEUE_PRIORITY_LABELS,
  QUEUE_TYPE_LABELS,
  type QueueEntryRecord,
} from '@/types/queue.types';

export interface CreateQueueEntryModalProps {
  open: boolean;
  onClose: () => void;
  branchId: string;
  branchOptions: Array<{ id: string; name: string; code: string }>;
  onSuccess?: (entry: QueueEntryRecord) => void;
}

export function CreateQueueEntryModal({
  open,
  onClose,
  branchId,
  branchOptions,
  onSuccess,
}: CreateQueueEntryModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [patientSearch, setPatientSearch] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateQueueEntryFormValues>({
    resolver: zodResolver(createQueueEntrySchema),
    defaultValues: {
      branchId,
      patientId: '',
      queueType: 'CONSULTATION',
      priority: 'NORMAL',
      doctorId: '',
      appointmentId: '',
      roomNumber: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      branchId,
      patientId: '',
      queueType: 'CONSULTATION',
      priority: 'NORMAL',
      doctorId: '',
      appointmentId: '',
      roomNumber: '',
      notes: '',
    });
  }, [open, branchId, reset]);

  const selectedBranchId = watch('branchId');

  const patientsQuery = useQuery({
    queryKey: ['patients-queue-picker', patientSearch],
    queryFn: () =>
      patientsService.search({
        ...(patientSearch.trim() ? { search: patientSearch.trim() } : {}),
        limit: 50,
      }),
    enabled: open,
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors-queue-picker', selectedBranchId],
    queryFn: () =>
      doctorsService.list({
        ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
        limit: 100,
      }),
    enabled: open && Boolean(selectedBranchId),
  });

  const mutation = useMutation({
    mutationFn: (values: CreateQueueEntryFormValues) =>
      queuesService.createEntry({
        branchId: values.branchId,
        patientId: values.patientId,
        queueType: values.queueType,
        priority: values.priority,
        ...(values.doctorId ? { doctorId: values.doctorId } : {}),
        ...(values.appointmentId ? { appointmentId: values.appointmentId } : {}),
        ...(values.roomNumber ? { roomNumber: values.roomNumber } : {}),
        ...(values.notes ? { notes: values.notes } : {}),
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['queue-snapshot'] });
      onSuccess?.(created);
      onClose();
    },
    onError: (err) => {
      setServerError(getApiErrorMessage(err));
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Issue Queue Token"
      description="Add an eligible patient visit to the branch queue."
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

        <FormSelect
          label="Branch"
          error={errors.branchId?.message}
          options={branchOptions.map((b) => ({
            label: `${b.name} (${b.code})`,
            value: b.id,
          }))}
          {...register('branchId')}
        />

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
            label="Queue Type"
            error={errors.queueType?.message}
            options={Object.entries(QUEUE_TYPE_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            {...register('queueType')}
          />

          <FormSelect
            label="Priority"
            error={errors.priority?.message}
            options={Object.entries(QUEUE_PRIORITY_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            {...register('priority')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            label="Assigned Doctor (Optional)"
            error={errors.doctorId?.message}
            options={[
              { label: 'Unassigned / Any', value: '' },
              ...(doctorsQuery.data?.data ?? []).map((d) => ({
                label: `Dr. ${d.user.firstName} ${d.user.lastName}`,
                value: d.id,
              })),
            ]}
            {...register('doctorId')}
          />

          <FormInput
            label="Room Number (Optional)"
            placeholder="e.g. 301"
            error={errors.roomNumber?.message}
            {...register('roomNumber')}
          />
        </div>

        <FormInput
          label="Notes (Optional)"
          placeholder="Triage or desk notes"
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Issue token
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

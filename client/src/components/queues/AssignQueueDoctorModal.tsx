import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { assignQueueDoctorSchema, type AssignQueueDoctorFormValues } from '@/schemas/queue.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { doctorsService } from '@/services/doctors.service';
import { queuesService } from '@/services/queues.service';
import type { QueueEntryRecord } from '@/types/queue.types';

export interface AssignQueueDoctorModalProps {
  open: boolean;
  onClose: () => void;
  entry: QueueEntryRecord | null;
  onSuccess?: (entry: QueueEntryRecord) => void;
}

export function AssignQueueDoctorModal({
  open,
  onClose,
  entry,
  onSuccess,
}: AssignQueueDoctorModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AssignQueueDoctorFormValues>({
    resolver: zodResolver(assignQueueDoctorSchema),
    defaultValues: {
      doctorId: '',
      roomNumber: '',
    },
  });

  useEffect(() => {
    if (!open || !entry) return;
    setServerError(null);
    reset({
      doctorId: entry.doctorId ?? '',
      roomNumber: entry.roomNumber ?? '',
    });
  }, [open, entry, reset]);

  const doctorsQuery = useQuery({
    queryKey: ['doctors-queue-assign', entry?.branchId],
    queryFn: () =>
      doctorsService.list({
        ...(entry?.branchId ? { branchId: entry.branchId } : {}),
        limit: 100,
      }),
    enabled: open && Boolean(entry?.branchId),
  });

  const mutation = useMutation({
    mutationFn: (values: AssignQueueDoctorFormValues) =>
      queuesService.assignDoctor(entry!.id, {
        doctorId: values.doctorId,
        ...(values.roomNumber ? { roomNumber: values.roomNumber } : {}),
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['queue-snapshot'] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => {
      setServerError(getApiErrorMessage(err));
    },
  });

  if (!entry) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Assign Doctor · Token ${entry.tokenCode}`}
      description={`${entry.patient.firstName} ${entry.patient.lastName} (${entry.patient.patientCode})`}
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
          label="Doctor"
          error={errors.doctorId?.message}
          options={[
            { label: 'Select a doctor...', value: '' },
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

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Assign doctor
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

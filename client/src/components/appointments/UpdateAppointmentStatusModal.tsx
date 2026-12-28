import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import {
  updateAppointmentStatusSchema,
  type UpdateAppointmentStatusFormValues,
} from '@/schemas/appointment.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { appointmentsService } from '@/services/appointments.service';
import {
  ALLOWED_APPOINTMENT_TRANSITIONS,
  APPOINTMENT_STATUS_LABELS,
  type AppointmentRecord,
} from '@/types/appointment.types';

export interface UpdateAppointmentStatusModalProps {
  open: boolean;
  onClose: () => void;
  appointment: AppointmentRecord | null;
  onSuccess?: (appointment: AppointmentRecord) => void;
}

export function UpdateAppointmentStatusModal({
  open,
  onClose,
  appointment,
  onSuccess,
}: UpdateAppointmentStatusModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const allowedNext = appointment
    ? ALLOWED_APPOINTMENT_TRANSITIONS[appointment.status]
    : [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateAppointmentStatusFormValues>({
    resolver: zodResolver(updateAppointmentStatusSchema),
    defaultValues: {
      status: allowedNext[0] ?? 'CONFIRMED',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open || !appointment) return;
    setServerError(null);
    const next = ALLOWED_APPOINTMENT_TRANSITIONS[appointment.status];
    reset({
      status: next[0] ?? appointment.status,
      notes: appointment.notes ?? '',
    });
  }, [open, appointment, reset]);

  const mutation = useMutation({
    mutationFn: (values: UpdateAppointmentStatusFormValues) =>
      appointmentsService.updateStatus(appointment!.id, {
        status: values.status,
        ...(values.notes ? { notes: values.notes } : {}),
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['appointment', updated.id] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => {
      setServerError(getApiErrorMessage(err));
    },
  });

  if (!appointment) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Update Status · ${appointment.appointmentNumber}`}
      description={`Current status: ${APPOINTMENT_STATUS_LABELS[appointment.status]}`}
    >
      <form onSubmit={handleSubmit((v) => { setServerError(null); mutation.mutate(v); })} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            {serverError}
          </div>
        )}

        <FormSelect
          label="Next Status"
          error={errors.status?.message}
          options={allowedNext.map((status) => ({
            value: status,
            label: APPOINTMENT_STATUS_LABELS[status],
          }))}
          {...register('status')}
        />

        <FormInput
          label="Clinical / Desk Notes (Optional)"
          placeholder="Optional status update notes"
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Update status
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

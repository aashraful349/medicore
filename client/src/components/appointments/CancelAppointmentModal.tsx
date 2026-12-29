import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import {
  cancelAppointmentSchema,
  type CancelAppointmentFormValues,
} from '@/schemas/appointment.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { appointmentsService } from '@/services/appointments.service';
import type { AppointmentRecord } from '@/types/appointment.types';

export interface CancelAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  appointment: AppointmentRecord | null;
  onSuccess?: (appointment: AppointmentRecord) => void;
}

export function CancelAppointmentModal({
  open,
  onClose,
  appointment,
  onSuccess,
}: CancelAppointmentModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CancelAppointmentFormValues>({
    resolver: zodResolver(cancelAppointmentSchema),
    defaultValues: { cancellationReason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ cancellationReason: '' });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values: CancelAppointmentFormValues) =>
      appointmentsService.cancel(appointment!.id, {
        cancellationReason: values.cancellationReason,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['appointment', updated.id] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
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
      title={`Cancel Appointment · ${appointment.appointmentNumber}`}
      description="This action cannot be undone. Please record a cancellation reason."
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

        <FormInput
          label="Cancellation Reason"
          placeholder="e.g. Patient requested rescheduling"
          error={errors.cancellationReason?.message}
          {...register('cancellationReason')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Keep appointment
          </Button>
          <Button
            type="submit"
            variant="danger"
            isLoading={isSubmitting || mutation.isPending}
          >
            Cancel appointment
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

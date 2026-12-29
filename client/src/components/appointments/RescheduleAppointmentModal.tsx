import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import {
  rescheduleAppointmentSchema,
  type RescheduleAppointmentFormValues,
} from '@/schemas/appointment.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { appointmentsService } from '@/services/appointments.service';
import { branchesService } from '@/services/branches.service';
import { doctorsService } from '@/services/doctors.service';
import type { AppointmentRecord } from '@/types/appointment.types';

export interface RescheduleAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  appointment: AppointmentRecord | null;
  onSuccess?: (appointment: AppointmentRecord) => void;
}

export function RescheduleAppointmentModal({
  open,
  onClose,
  appointment,
  onSuccess,
}: RescheduleAppointmentModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RescheduleAppointmentFormValues>({
    resolver: zodResolver(rescheduleAppointmentSchema),
    defaultValues: {
      branchId: '',
      date: '',
      slotKey: '',
      reason: '',
    },
  });

  useEffect(() => {
    if (!open || !appointment) return;
    setServerError(null);
    reset({
      branchId: appointment.branchId,
      date: appointment.scheduledStartAt.slice(0, 10),
      slotKey: '',
      reason: appointment.reason ?? '',
    });
  }, [open, appointment, reset]);

  const selectedBranchId = watch('branchId');
  const selectedDate = watch('date');
  const selectedSlotKey = watch('slotKey');

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
    enabled: open,
  });

  const availabilityQuery = useQuery({
    queryKey: ['doctor-availability', appointment?.doctorId, selectedBranchId, selectedDate],
    queryFn: () =>
      doctorsService.getAvailability(appointment!.doctorId, {
        branchId: selectedBranchId,
        date: selectedDate,
      }),
    enabled: open && Boolean(appointment?.doctorId && selectedBranchId && selectedDate),
  });

  const availableSlots = availabilityQuery.data ?? [];

  const mutation = useMutation({
    mutationFn: async (values: RescheduleAppointmentFormValues) => {
      if (!appointment) throw new Error('Appointment not selected');
      const slot = availableSlots.find((s) => `${s.startAt}|${s.endAt}` === values.slotKey);
      if (!slot) {
        throw new Error('Selected time slot is no longer available.');
      }

      return appointmentsService.reschedule(appointment.id, {
        branchId: values.branchId,
        scheduleId: slot.scheduleId,
        scheduledStartAt: slot.startAt,
        scheduledEndAt: slot.endAt,
        ...(values.reason ? { reason: values.reason } : {}),
      });
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['appointment', updated.id] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => {
      setServerError(err instanceof Error && !('response' in err) ? err.message : getApiErrorMessage(err));
    },
  });

  if (!appointment) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Reschedule · ${appointment.appointmentNumber}`}
      description={`Dr. ${appointment.doctor.user.firstName} ${appointment.doctor.user.lastName}`}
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            label="Branch"
            error={errors.branchId?.message}
            options={(branchesQuery.data ?? []).map((b) => ({
              label: `${b.name} (${b.code})`,
              value: b.id,
            }))}
            {...register('branchId', { onChange: () => setValue('slotKey', '') })}
          />

          <FormInput
            label="New Date"
            type="date"
            error={errors.date?.message}
            {...register('date', { onChange: () => setValue('slotKey', '') })}
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">Available Time Slots</label>
          {availabilityQuery.isLoading ? (
            <p className="text-xs text-slate-500">Loading available slots...</p>
          ) : availableSlots.length === 0 ? (
            <p className="rounded-lg border border-dashed border-amber-200 bg-amber-50/50 px-3.5 py-3 text-xs text-amber-800">
              No scheduled slots found on {selectedDate}.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {availableSlots.map((slot) => {
                const key = `${slot.startAt}|${slot.endAt}`;
                const isSelected = selectedSlotKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setValue('slotKey', key, { shouldValidate: true })}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {slot.startTime} - {slot.endTime}
                  </button>
                );
              })}
            </div>
          )}
          {errors.slotKey?.message && (
            <p className="text-xs font-medium text-rose-600">{errors.slotKey.message}</p>
          )}
        </div>

        <FormInput
          label="Reason (Optional)"
          placeholder="Updated reason for visit"
          error={errors.reason?.message}
          {...register('reason')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Save new time
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

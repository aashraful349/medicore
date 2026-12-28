import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { bookAppointmentSchema, type BookAppointmentFormValues } from '@/schemas/appointment.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { appointmentsService } from '@/services/appointments.service';
import { branchesService } from '@/services/branches.service';
import { doctorsService } from '@/services/doctors.service';
import { patientsService } from '@/services/patients.service';
import { APPOINTMENT_TYPE_LABELS, type AppointmentRecord } from '@/types/appointment.types';

export interface BookAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  defaultDoctorId?: string;
  defaultBranchId?: string;
  onSuccess?: (appointment: AppointmentRecord) => void;
}

function getDefaultDate(): string {
  const d = new Date(Date.now() + 86_400_000);
  return d.toISOString().slice(0, 10);
}

export function BookAppointmentModal({
  open,
  onClose,
  defaultDoctorId = '',
  defaultBranchId = '',
  onSuccess,
}: BookAppointmentModalProps) {
  const { user } = useAuth();
  const isPatient = user?.role === 'PATIENT';
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [patientSearch, setPatientSearch] = useState('');

  const initialBranchId =
    defaultBranchId ||
    (user?.role === 'RECEPTIONIST' ? user.branches[0]?.branchId ?? '' : '');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BookAppointmentFormValues>({
    resolver: zodResolver(bookAppointmentSchema),
    defaultValues: {
      patientId: '',
      branchId: initialBranchId,
      doctorId: defaultDoctorId,
      date: getDefaultDate(),
      slotKey: '',
      type: 'IN_PERSON',
      reason: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      patientId: '',
      branchId: initialBranchId,
      doctorId: defaultDoctorId,
      date: getDefaultDate(),
      slotKey: '',
      type: 'IN_PERSON',
      reason: '',
      notes: '',
    });
  }, [open, initialBranchId, defaultDoctorId, reset]);

  const selectedBranchId = watch('branchId');
  const selectedDoctorId = watch('doctorId');
  const selectedDate = watch('date');
  const selectedSlotKey = watch('slotKey');

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
    enabled: open,
  });

  const branchOptions = useMemo(() => {
    const all = branchesQuery.data ?? [];
    if (user?.role === 'RECEPTIONIST' && user.branches.length > 0) {
      const allowed = new Set(user.branches.map((b) => b.branchId));
      return all.filter((b) => allowed.has(b.id));
    }
    return all;
  }, [branchesQuery.data, user]);

  const patientsQuery = useQuery({
    queryKey: ['patients-picker', patientSearch],
    queryFn: () =>
      patientsService.search({
        ...(patientSearch.trim() ? { search: patientSearch.trim() } : {}),
        limit: 50,
      }),
    enabled: open && !isPatient,
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors-picker', selectedBranchId],
    queryFn: () =>
      doctorsService.list({
        ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
        limit: 100,
      }),
    enabled: open && Boolean(selectedBranchId),
  });

  const availabilityQuery = useQuery({
    queryKey: ['doctor-availability', selectedDoctorId, selectedBranchId, selectedDate],
    queryFn: () =>
      doctorsService.getAvailability(selectedDoctorId, {
        branchId: selectedBranchId,
        date: selectedDate,
      }),
    enabled: open && Boolean(selectedDoctorId && selectedBranchId && selectedDate),
  });

  const availableSlots = availabilityQuery.data ?? [];

  const mutation = useMutation({
    mutationFn: async (values: BookAppointmentFormValues) => {
      if (!isPatient && !values.patientId) {
        throw new Error('Please select a patient for this appointment.');
      }

      const slot = availableSlots.find(
        (s) => `${s.startAt}|${s.endAt}` === values.slotKey,
      );
      if (!slot) {
        throw new Error('Selected time slot is no longer available.');
      }

      return appointmentsService.book({
        ...(!isPatient && values.patientId ? { patientId: values.patientId } : {}),
        doctorId: values.doctorId,
        branchId: values.branchId,
        scheduleId: slot.scheduleId,
        scheduledStartAt: slot.startAt,
        scheduledEndAt: slot.endAt,
        type: values.type,
        ...(values.reason ? { reason: values.reason } : {}),
        ...(values.notes ? { notes: values.notes } : {}),
      });
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
      onSuccess?.(created);
      onClose();
    },
    onError: (err) => {
      setServerError(err instanceof Error && !('response' in err) ? err.message : getApiErrorMessage(err));
    },
  });

  const onSubmit = (values: BookAppointmentFormValues) => {
    setServerError(null);
    mutation.mutate(values);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Book Appointment"
      description="Select a branch, physician, date, and available time slot."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            {serverError}
          </div>
        )}

        {!isPatient && (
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
        )}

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
            {...register('branchId', {
              onChange: () => {
                setValue('doctorId', '');
                setValue('slotKey', '');
              },
            })}
          />

          <FormSelect
            label="Doctor"
            error={errors.doctorId?.message}
            disabled={!selectedBranchId}
            options={[
              {
                label: selectedBranchId ? 'Select a doctor...' : 'Select branch first',
                value: '',
              },
              ...(doctorsQuery.data?.data ?? []).map((d) => ({
                label: `Dr. ${d.user.firstName} ${d.user.lastName} · ${d.qualification}`,
                value: d.id,
              })),
            ]}
            {...register('doctorId', {
              onChange: () => setValue('slotKey', ''),
            })}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Appointment Date"
            type="date"
            error={errors.date?.message}
            {...register('date', {
              onChange: () => setValue('slotKey', ''),
            })}
          />

          <FormSelect
            label="Visit Type"
            error={errors.type?.message}
            options={Object.entries(APPOINTMENT_TYPE_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            {...register('type')}
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">Available Time Slots</label>
          {!selectedBranchId || !selectedDoctorId || !selectedDate ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-500">
              Choose a branch, doctor, and date to load live slot availability.
            </p>
          ) : availabilityQuery.isLoading ? (
            <p className="text-xs text-slate-500">Loading available slots...</p>
          ) : availabilityQuery.isError ? (
            <p className="text-xs font-medium text-rose-600">
              {getApiErrorMessage(availabilityQuery.error)}
            </p>
          ) : availableSlots.length === 0 ? (
            <p className="rounded-lg border border-dashed border-amber-200 bg-amber-50/50 px-3.5 py-3 text-xs text-amber-800">
              No scheduled slots found for this doctor on {selectedDate}.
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
          label="Reason for Visit (Optional)"
          placeholder="Brief symptom or consultation reason"
          error={errors.reason?.message}
          {...register('reason')}
        />

        <FormInput
          label="Notes (Optional)"
          placeholder="Additional preparation or intake notes"
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Confirm booking
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import {
  doctorScheduleSchema,
  type DoctorScheduleFormValues,
} from '@/schemas/doctor.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { doctorsService } from '@/services/doctors.service';
import {
  DAY_OF_WEEK_LABELS,
  type DoctorBranchAssignment,
  type DoctorScheduleRecord,
} from '@/types/doctor.types';

export interface ScheduleFormModalProps {
  open: boolean;
  onClose: () => void;
  doctorId: string;
  assignedBranches: DoctorBranchAssignment[];
  schedule?: DoctorScheduleRecord | null;
  onSuccess?: (mode: 'create' | 'edit') => void;
}

export function ScheduleFormModal({
  open,
  onClose,
  doctorId,
  assignedBranches,
  schedule,
  onSuccess,
}: ScheduleFormModalProps) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(schedule);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DoctorScheduleFormValues>({
    resolver: zodResolver(doctorScheduleSchema) as never,
    defaultValues: {
      branchId: assignedBranches[0]?.branchId ?? '',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '13:00',
      slotDurationMinutes: 20,
      roomNumber: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (schedule) {
      reset({
        branchId: schedule.branchId,
        dayOfWeek: schedule.dayOfWeek,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        slotDurationMinutes: schedule.slotDurationMinutes,
        roomNumber: schedule.roomNumber ?? '',
        isActive: schedule.isActive,
      });
    } else {
      reset({
        branchId: assignedBranches[0]?.branchId ?? '',
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '13:00',
        slotDurationMinutes: 20,
        roomNumber: '',
        isActive: true,
      });
    }
  }, [open, schedule, assignedBranches, reset]);

  const mutation = useMutation({
    mutationFn: async (values: DoctorScheduleFormValues) => {
      if (isEdit && schedule) {
        return doctorsService.updateSchedule(doctorId, schedule.id, {
          startTime: values.startTime,
          endTime: values.endTime,
          slotDurationMinutes: values.slotDurationMinutes,
          roomNumber: values.roomNumber || null,
          isActive: values.isActive ?? true,
        });
      }

      return doctorsService.createSchedule(doctorId, {
        branchId: values.branchId,
        dayOfWeek: values.dayOfWeek,
        startTime: values.startTime,
        endTime: values.endTime,
        slotDurationMinutes: values.slotDurationMinutes,
        ...(values.roomNumber ? { roomNumber: values.roomNumber } : {}),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['doctor-schedules', doctorId] });
      await queryClient.invalidateQueries({ queryKey: ['doctor-availability', doctorId] });
      onSuccess?.(isEdit ? 'edit' : 'create');
      onClose();
    },
    onError: (error) => {
      setServerError(getApiErrorMessage(error, 'Failed to save schedule'));
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Branch Schedule' : 'Add Branch Schedule'}
      description="Configure weekly clinic hours. Overlapping weekday schedules across branches are prevented."
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {serverError}
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4"
        noValidate
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormSelect
            label="Branch"
            disabled={isEdit}
            error={errors.branchId?.message}
            options={assignedBranches.map((b) => ({
              label: `${b.branch.code} — ${b.branch.name}`,
              value: b.branchId,
            }))}
            {...register('branchId')}
          />

          <FormSelect
            label="Day of week"
            disabled={isEdit}
            error={errors.dayOfWeek?.message}
            options={Object.entries(DAY_OF_WEEK_LABELS).map(([num, label]) => ({
              label,
              value: num,
            }))}
            {...register('dayOfWeek')}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Start time (HH:mm)"
            placeholder="09:00"
            error={errors.startTime?.message}
            {...register('startTime')}
          />
          <FormInput
            label="End time (HH:mm)"
            placeholder="13:00"
            error={errors.endTime?.message}
            {...register('endTime')}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Slot duration (minutes)"
            type="number"
            min={5}
            max={180}
            error={errors.slotDurationMinutes?.message}
            {...register('slotDurationMinutes')}
          />
          <FormInput
            label="Room number (optional)"
            placeholder="301"
            error={errors.roomNumber?.message}
            {...register('roomNumber')}
          />
        </div>

        {isEdit && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              {...register('isActive')}
            />
            Active schedule
          </label>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            {isEdit ? 'Save schedule' : 'Create schedule'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

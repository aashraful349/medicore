import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { doctorFormSchema, type DoctorFormValues } from '@/schemas/doctor.schema';
import { getApiErrorMessage } from '@/services/api-client';
import {
  doctorsService,
  type CreateDoctorPayload,
  type UpdateDoctorPayload,
} from '@/services/doctors.service';
import type { DoctorRecord } from '@/types/doctor.types';

export interface DoctorFormModalProps {
  open: boolean;
  onClose: () => void;
  doctor?: DoctorRecord | null;
  onSuccess?: (doctor: DoctorRecord, mode: 'create' | 'edit') => void;
}

export function DoctorFormModal({
  open,
  onClose,
  doctor,
  onSuccess,
}: DoctorFormModalProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isEdit = Boolean(doctor);
  const isAdmin = user?.role === 'ADMIN';
  const [serverError, setServerError] = useState<string | null>(null);

  const specsQuery = useQuery({
    queryKey: ['specializations'],
    queryFn: () => doctorsService.listSpecializations(false),
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorFormSchema) as never,
    defaultValues: {
      userId: '',
      licenseNumber: '',
      qualification: '',
      bio: '',
      yearsExperience: 0,
      consultationFee: '150.00',
      specializationIds: [],
      primarySpecializationId: '',
      isActive: true,
    },
  });

  const selectedSpecIds = watch('specializationIds');

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (doctor) {
      const specIds = doctor.specializations.map((s) => s.specialization.id);
      const primarySpec = doctor.specializations.find((s) => s.isPrimary)?.specialization.id ?? '';
      reset({
        userId: doctor.userId,
        licenseNumber: doctor.licenseNumber,
        qualification: doctor.qualification,
        bio: doctor.bio ?? '',
        yearsExperience: doctor.yearsExperience,
        consultationFee: String(doctor.consultationFee),
        specializationIds: specIds,
        primarySpecializationId: primarySpec,
        isActive: doctor.isActive,
      });
    } else {
      reset({
        userId: '',
        licenseNumber: '',
        qualification: '',
        bio: '',
        yearsExperience: 0,
        consultationFee: '150.00',
        specializationIds: [],
        primarySpecializationId: '',
        isActive: true,
      });
    }
  }, [open, doctor, reset]);

  const toggleSpecialization = (specId: string) => {
    const next = selectedSpecIds.includes(specId)
      ? selectedSpecIds.filter((id) => id !== specId)
      : [...selectedSpecIds, specId];
    setValue('specializationIds', next, { shouldValidate: true });
  };

  const mutation = useMutation({
    mutationFn: async (values: DoctorFormValues) => {
      if (isEdit && doctor) {
        const payload: UpdateDoctorPayload = {
          qualification: values.qualification,
          bio: values.bio || null,
          yearsExperience: values.yearsExperience,
          consultationFee: values.consultationFee,
          specializationIds: values.specializationIds,
          ...(values.primarySpecializationId
            ? { primarySpecializationId: values.primarySpecializationId }
            : {}),
        };
        if (isAdmin && values.isActive !== undefined) {
          payload.isActive = values.isActive;
        }
        return doctorsService.update(doctor.id, payload);
      }

      if (!values.userId || !values.licenseNumber) {
        throw new Error('User ID and License Number are required to create a doctor profile');
      }

      const createPayload: CreateDoctorPayload = {
        userId: values.userId,
        licenseNumber: values.licenseNumber,
        qualification: values.qualification,
        yearsExperience: values.yearsExperience,
        consultationFee: values.consultationFee,
        specializationIds: values.specializationIds,
        ...(values.bio ? { bio: values.bio } : {}),
        ...(values.primarySpecializationId
          ? { primarySpecializationId: values.primarySpecializationId }
          : {}),
      };
      return doctorsService.create(createPayload);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['doctors'] });
      await queryClient.invalidateQueries({ queryKey: ['doctor', saved.id] });
      onSuccess?.(saved, isEdit ? 'edit' : 'create');
      onClose();
    },
    onError: (error) => {
      setServerError(getApiErrorMessage(error, 'Failed to save doctor profile'));
    },
  });

  const availableSpecs = specsQuery.data ?? [];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        isEdit
          ? `Edit Doctor — Dr. ${doctor?.user.firstName} ${doctor?.user.lastName}`
          : 'Create Doctor Profile'
      }
      description={
        isEdit
          ? 'Update qualifications, consultation fee, and specializations.'
          : 'Link an existing DOCTOR user account to a clinical profile.'
      }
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
        className="max-h-[70vh] space-y-4 overflow-y-auto pr-1"
        noValidate
      >
        {!isEdit && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="User ID (DOCTOR account UUID)"
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              error={errors.userId?.message}
              {...register('userId')}
            />
            <FormInput
              label="Medical license number"
              placeholder="MA-MED-100999"
              error={errors.licenseNumber?.message}
              {...register('licenseNumber')}
            />
          </div>
        )}

        <FormInput
          label="Qualification"
          placeholder="MD, FACC"
          error={errors.qualification?.message}
          {...register('qualification')}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Years of experience"
            type="number"
            min={0}
            max={80}
            error={errors.yearsExperience?.message}
            {...register('yearsExperience')}
          />
          <FormInput
            label="Default consultation fee (USD)"
            placeholder="150.00"
            error={errors.consultationFee?.message}
            {...register('consultationFee')}
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">Specializations</label>
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3">
            {availableSpecs.map((spec) => (
              <label key={spec.id} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={selectedSpecIds.includes(spec.id)}
                  onChange={() => toggleSpecialization(spec.id)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>{spec.name}</span>
              </label>
            ))}
          </div>
          {errors.specializationIds?.message && (
            <p className="text-xs font-medium text-rose-600">{errors.specializationIds.message}</p>
          )}
        </div>

        {selectedSpecIds.length > 0 && (
          <FormSelect
            label="Primary specialization"
            options={[
              { label: 'Auto (first selected)', value: '' },
              ...availableSpecs
                .filter((s) => selectedSpecIds.includes(s.id))
                .map((s) => ({ label: s.name, value: s.id })),
            ]}
            {...register('primarySpecializationId')}
          />
        )}

        <FormInput
          label="Biography (optional)"
          placeholder="Clinical focus and background"
          error={errors.bio?.message}
          {...register('bio')}
        />

        {isEdit && isAdmin && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              {...register('isActive')}
            />
            Active doctor profile
          </label>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting || mutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            {isEdit ? 'Save changes' : 'Create doctor'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

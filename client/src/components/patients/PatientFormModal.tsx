import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { patientFormSchema, type PatientFormValues } from '@/schemas/patient.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import {
  patientsService,
  type CreatePatientPayload,
  type UpdatePatientPayload,
} from '@/services/patients.service';
import type { BloodGroup, PatientRecord } from '@/types/patient.types';

export interface PatientFormModalProps {
  open: boolean;
  onClose: () => void;
  patient?: PatientRecord | null;
  onSuccess?: (patient: PatientRecord, mode: 'create' | 'edit') => void;
}

export function PatientFormModal({
  open,
  onClose,
  patient,
  onSuccess,
}: PatientFormModalProps) {
  const { user, selectedBranchId } = useAuth();
  const queryClient = useQueryClient();
  const isEdit = Boolean(patient);
  const isStaff = user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';
  const [serverError, setServerError] = useState<string | null>(null);

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
    enabled: open && isStaff,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: {
      registeredBranchId: selectedBranchId ?? '',
      firstName: '',
      lastName: '',
      dateOfBirth: '',
      gender: 'FEMALE',
      bloodGroup: '',
      phone: '',
      email: '',
      address: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      allergies: '',
      chronicConditions: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (patient) {
      reset({
        registeredBranchId: patient.registeredBranchId ?? '',
        firstName: patient.firstName,
        lastName: patient.lastName,
        dateOfBirth: patient.dateOfBirth.slice(0, 10),
        gender: patient.gender,
        bloodGroup: patient.bloodGroup ?? '',
        phone: patient.phone,
        email: patient.email ?? '',
        address: patient.address ?? '',
        emergencyContactName: patient.emergencyContactName ?? '',
        emergencyContactPhone: patient.emergencyContactPhone ?? '',
        allergies: patient.allergies ?? '',
        chronicConditions: patient.chronicConditions ?? '',
        isActive: patient.isActive,
      });
    } else {
      reset({
        registeredBranchId: selectedBranchId ?? '',
        firstName: '',
        lastName: '',
        dateOfBirth: '',
        gender: 'FEMALE',
        bloodGroup: '',
        phone: '',
        email: '',
        address: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        allergies: '',
        chronicConditions: '',
        isActive: true,
      });
    }
  }, [open, patient, selectedBranchId, reset]);

  const mutation = useMutation({
    mutationFn: async (values: PatientFormValues) => {
      if (isEdit && patient) {
        const payload: UpdatePatientPayload = {
          firstName: values.firstName,
          lastName: values.lastName,
          dateOfBirth: values.dateOfBirth,
          gender: values.gender,
          phone: values.phone,
          bloodGroup: values.bloodGroup ? (values.bloodGroup as BloodGroup) : null,
          email: values.email || null,
          address: values.address || null,
          emergencyContactName: values.emergencyContactName || null,
          emergencyContactPhone: values.emergencyContactPhone || null,
          allergies: values.allergies || null,
          chronicConditions: values.chronicConditions || null,
        };
        if (isStaff) {
          payload.registeredBranchId = values.registeredBranchId || null;
          payload.isActive = values.isActive ?? true;
        }
        return patientsService.update(patient.id, payload);
      }

      const createPayload: CreatePatientPayload = {
        firstName: values.firstName,
        lastName: values.lastName,
        dateOfBirth: values.dateOfBirth,
        gender: values.gender,
        phone: values.phone,
        ...(values.registeredBranchId ? { registeredBranchId: values.registeredBranchId } : {}),
        ...(values.bloodGroup ? { bloodGroup: values.bloodGroup as BloodGroup } : {}),
        ...(values.email ? { email: values.email } : {}),
        ...(values.address ? { address: values.address } : {}),
        ...(values.emergencyContactName
          ? { emergencyContactName: values.emergencyContactName }
          : {}),
        ...(values.emergencyContactPhone
          ? { emergencyContactPhone: values.emergencyContactPhone }
          : {}),
        ...(values.allergies ? { allergies: values.allergies } : {}),
        ...(values.chronicConditions ? { chronicConditions: values.chronicConditions } : {}),
      };
      return patientsService.create(createPayload);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['patients'] });
      await queryClient.invalidateQueries({ queryKey: ['patient', saved.id] });
      onSuccess?.(saved, isEdit ? 'edit' : 'create');
      onClose();
    },
    onError: (error) => {
      setServerError(getApiErrorMessage(error, 'Failed to save patient profile'));
    },
  });

  const branchOptions =
    user?.role === 'ADMIN'
      ? (branchesQuery.data ?? []).map((b) => ({
          label: `${b.code} — ${b.name}`,
          value: b.id,
        }))
      : (user?.branches ?? []).map((b) => ({
          label: `${b.branchCode} — ${b.branchName}`,
          value: b.branchId,
        }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Patient (${patient?.patientCode})` : 'Register New Patient'}
      description={
        isEdit
          ? 'Update centralized patient demographics and clinical notes.'
          : 'Create a centralized patient profile accessible across MediCore branches.'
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="First name"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <FormInput
            label="Last name"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormInput
            label="Date of birth"
            type="date"
            error={errors.dateOfBirth?.message}
            {...register('dateOfBirth')}
          />
          <FormSelect
            label="Gender"
            error={errors.gender?.message}
            options={[
              { label: 'Female', value: 'FEMALE' },
              { label: 'Male', value: 'MALE' },
              { label: 'Other', value: 'OTHER' },
              { label: 'Prefer not to say', value: 'PREFER_NOT_TO_SAY' },
            ]}
            {...register('gender')}
          />
          <FormSelect
            label="Blood group"
            error={errors.bloodGroup?.message}
            options={[
              { label: 'Unknown', value: '' },
              { label: 'A+', value: 'A_POSITIVE' },
              { label: 'A-', value: 'A_NEGATIVE' },
              { label: 'B+', value: 'B_POSITIVE' },
              { label: 'B-', value: 'B_NEGATIVE' },
              { label: 'AB+', value: 'AB_POSITIVE' },
              { label: 'AB-', value: 'AB_NEGATIVE' },
              { label: 'O+', value: 'O_POSITIVE' },
              { label: 'O-', value: 'O_NEGATIVE' },
            ]}
            {...register('bloodGroup')}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Phone number"
            type="tel"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <FormInput
            label="Email (optional)"
            type="email"
            error={errors.email?.message}
            {...register('email')}
          />
        </div>

        {isStaff && (
          <FormSelect
            label="Registered branch"
            error={errors.registeredBranchId?.message}
            options={[{ label: 'Unassigned / Centralized', value: '' }, ...branchOptions]}
            {...register('registeredBranchId')}
          />
        )}

        <FormInput
          label="Address (optional)"
          error={errors.address?.message}
          {...register('address')}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Emergency contact name"
            error={errors.emergencyContactName?.message}
            {...register('emergencyContactName')}
          />
          <FormInput
            label="Emergency contact phone"
            type="tel"
            error={errors.emergencyContactPhone?.message}
            {...register('emergencyContactPhone')}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Allergies (optional)"
            placeholder="e.g. Penicillin"
            error={errors.allergies?.message}
            {...register('allergies')}
          />
          <FormInput
            label="Chronic conditions (optional)"
            placeholder="e.g. Hypertension"
            error={errors.chronicConditions?.message}
            {...register('chronicConditions')}
          />
        </div>

        {isEdit && isStaff && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              {...register('isActive')}
            />
            Active patient profile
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
            {isEdit ? 'Save changes' : 'Register patient'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

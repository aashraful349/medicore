import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import {
  assignDoctorBranchSchema,
  type AssignDoctorBranchFormValues,
} from '@/schemas/doctor.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { doctorsService } from '@/services/doctors.service';

export interface AssignBranchModalProps {
  open: boolean;
  onClose: () => void;
  doctorId: string;
  onSuccess?: () => void;
}

export function AssignBranchModal({
  open,
  onClose,
  doctorId,
  onSuccess,
}: AssignBranchModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AssignDoctorBranchFormValues>({
    resolver: zodResolver(assignDoctorBranchSchema),
    defaultValues: {
      branchId: '',
      roomNumber: '',
      consultationFee: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      branchId: branchesQuery.data?.[0]?.id ?? '',
      roomNumber: '',
      consultationFee: '',
    });
  }, [open, branchesQuery.data, reset]);

  const mutation = useMutation({
    mutationFn: (values: AssignDoctorBranchFormValues) =>
      doctorsService.assignBranch(doctorId, {
        branchId: values.branchId,
        ...(values.roomNumber ? { roomNumber: values.roomNumber } : {}),
        ...(values.consultationFee ? { consultationFee: values.consultationFee } : {}),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['doctor', doctorId] });
      await queryClient.invalidateQueries({ queryKey: ['doctors'] });
      onSuccess?.();
      onClose();
    },
    onError: (error) => {
      setServerError(getApiErrorMessage(error, 'Failed to assign branch'));
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Assign Doctor to Branch"
      description="Grant branch practice assignment with optional room and branch-specific consultation fee."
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
        <FormSelect
          label="Branch"
          error={errors.branchId?.message}
          options={[
            { label: 'Select branch...', value: '' },
            ...(branchesQuery.data ?? []).map((b) => ({
              label: `${b.code} — ${b.name} (${b.city})`,
              value: b.id,
            })),
          ]}
          {...register('branchId')}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Room number (optional)"
            placeholder="301"
            error={errors.roomNumber?.message}
            {...register('roomNumber')}
          />
          <FormInput
            label="Branch fee override (optional)"
            placeholder="195.00"
            error={errors.consultationFee?.message}
            {...register('consultationFee')}
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Assign branch
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

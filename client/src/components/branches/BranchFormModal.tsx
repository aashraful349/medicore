import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { branchFormSchema, type BranchFormValues } from '@/schemas/branch.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import type { BranchRecord } from '@/types/branch.types';

export interface BranchFormModalProps {
  open: boolean;
  onClose: () => void;
  branch?: BranchRecord | null;
  onSuccess?: (branch: BranchRecord) => void;
}

export function BranchFormModal({ open, onClose, branch, onSuccess }: BranchFormModalProps) {
  const isEdit = Boolean(branch);
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BranchFormValues>({
    resolver: zodResolver(branchFormSchema),
    defaultValues: {
      code: '',
      name: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'US',
      phone: '',
      email: '',
      timezone: 'UTC',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (branch) {
      reset({
        code: branch.code,
        name: branch.name,
        addressLine1: branch.addressLine1,
        addressLine2: branch.addressLine2 ?? '',
        city: branch.city,
        state: branch.state ?? '',
        postalCode: branch.postalCode ?? '',
        country: branch.country,
        phone: branch.phone,
        email: branch.email ?? '',
        timezone: branch.timezone,
        isActive: branch.isActive,
      });
    } else {
      reset({
        code: '',
        name: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'US',
        phone: '',
        email: '',
        timezone: 'UTC',
        isActive: true,
      });
    }
  }, [open, branch, reset]);

  const mutation = useMutation({
    mutationFn: async (values: BranchFormValues) => {
      if (isEdit && branch) {
        return branchesService.update(branch.id, {
          name: values.name,
          addressLine1: values.addressLine1,
          addressLine2: values.addressLine2 ? values.addressLine2 : null,
          city: values.city,
          state: values.state ? values.state : null,
          postalCode: values.postalCode ? values.postalCode : null,
          country: values.country,
          phone: values.phone,
          email: values.email ? values.email : null,
          timezone: values.timezone,
          ...(values.isActive !== undefined ? { isActive: values.isActive } : {}),
        });
      }

      return branchesService.create({
        code: values.code,
        name: values.name,
        addressLine1: values.addressLine1,
        ...(values.addressLine2 ? { addressLine2: values.addressLine2 } : {}),
        city: values.city,
        ...(values.state ? { state: values.state } : {}),
        ...(values.postalCode ? { postalCode: values.postalCode } : {}),
        country: values.country,
        phone: values.phone,
        ...(values.email ? { email: values.email } : {}),
        timezone: values.timezone,
      });
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['branches'] });
      void queryClient.invalidateQueries({ queryKey: ['branches-list'] });
      void queryClient.invalidateQueries({ queryKey: ['branch', saved.id] });
      onSuccess?.(saved);
      onClose();
    },
    onError: (err) => {
      setServerError(getApiErrorMessage(err));
    },
  });

  const onSubmit = (values: BranchFormValues) => {
    setServerError(null);
    mutation.mutate(values);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Branch · ${branch?.code}` : 'Create Branch'}
      description={
        isEdit
          ? 'Update branch contact details, address, timezone, or active status.'
          : 'Register a new clinic or diagnostic center branch.'
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            {serverError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Branch Code"
            placeholder="e.g. DHK-MAIN"
            disabled={isEdit}
            error={errors.code?.message}
            hint={isEdit ? 'Branch code cannot be changed after creation.' : 'Uppercase letters, digits, and hyphens.'}
            {...register('code')}
          />
          <FormInput
            label="Branch Name"
            placeholder="e.g. MediCore Downtown"
            error={errors.name?.message}
            {...register('name')}
          />
        </div>

        <FormInput
          label="Address Line 1"
          placeholder="Street address"
          error={errors.addressLine1?.message}
          {...register('addressLine1')}
        />

        <FormInput
          label="Address Line 2 (Optional)"
          placeholder="Suite, floor, or building"
          error={errors.addressLine2?.message}
          {...register('addressLine2')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormInput
            label="City"
            placeholder="City"
            error={errors.city?.message}
            {...register('city')}
          />
          <FormInput
            label="State / Region"
            placeholder="Optional"
            error={errors.state?.message}
            {...register('state')}
          />
          <FormInput
            label="Postal Code"
            placeholder="Optional"
            error={errors.postalCode?.message}
            {...register('postalCode')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Country"
            placeholder="US"
            error={errors.country?.message}
            {...register('country')}
          />
          <FormInput
            label="Timezone"
            placeholder="UTC or Asia/Dhaka"
            error={errors.timezone?.message}
            {...register('timezone')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Phone"
            placeholder="+1-555-0100"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <FormInput
            label="Email (Optional)"
            type="email"
            placeholder="branch@medicore.local"
            error={errors.email?.message}
            {...register('email')}
          />
        </div>

        {isEdit && (
          <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              {...register('isActive')}
            />
            Branch is active and accepting operations
          </label>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            {isEdit ? 'Save changes' : 'Create branch'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

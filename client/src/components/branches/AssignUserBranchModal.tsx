import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { assignUserBranchSchema, type AssignUserBranchValues } from '@/schemas/branch.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import type { BranchUserAssignment } from '@/types/branch.types';

export interface AssignUserBranchModalProps {
  open: boolean;
  onClose: () => void;
  branchId: string;
  branchName: string;
  onSuccess?: (assignment: BranchUserAssignment) => void;
}

export function AssignUserBranchModal({
  open,
  onClose,
  branchId,
  branchName,
  onSuccess,
}: AssignUserBranchModalProps) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AssignUserBranchValues>({
    resolver: zodResolver(assignUserBranchSchema),
    defaultValues: {
      userId: '',
      isPrimary: false,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ userId: '', isPrimary: false });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values: AssignUserBranchValues) =>
      branchesService.assignUser(branchId, {
        userId: values.userId,
        isPrimary: values.isPrimary,
      }),
    onSuccess: (assignment) => {
      void queryClient.invalidateQueries({ queryKey: ['branch-users', branchId] });
      onSuccess?.(assignment);
      onClose();
    },
    onError: (err) => {
      setServerError(getApiErrorMessage(err));
    },
  });

  const onSubmit = (values: AssignUserBranchValues) => {
    setServerError(null);
    mutation.mutate(values);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Assign User to Branch"
      description={`Grant a staff or user account access to ${branchName}.`}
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

        <FormInput
          label="User ID (UUID)"
          placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
          error={errors.userId?.message}
          hint="Enter the user UUID (a user-search directory endpoint is not yet exposed by the backend)."
          {...register('userId')}
        />

        <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            {...register('isPrimary')}
          />
          Set as primary branch for this user
        </label>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Assign user
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

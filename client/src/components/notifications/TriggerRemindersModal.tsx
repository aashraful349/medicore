import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import {
  triggerRemindersSchema,
  type TriggerRemindersFormValues,
} from '@/schemas/notification.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { notificationsService } from '@/services/notifications.service';
import type { TriggerRemindersResult } from '@/types/notification.types';

export interface TriggerRemindersModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (result: TriggerRemindersResult) => void;
}

export function TriggerRemindersModal({
  open,
  onClose,
  onSuccess,
}: TriggerRemindersModalProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const defaultBranchId =
    user?.role === 'RECEPTIONIST' ? user.branches[0]?.branchId ?? '' : '';

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TriggerRemindersFormValues>({
    resolver: zodResolver(triggerRemindersSchema),
    defaultValues: {
      branchId: defaultBranchId,
      hoursAhead: 24,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      branchId: defaultBranchId,
      hoursAhead: 24,
    });
  }, [open, defaultBranchId, reset]);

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

  const mutation = useMutation({
    mutationFn: (values: TriggerRemindersFormValues) =>
      notificationsService.triggerReminders({
        ...(values.branchId ? { branchId: values.branchId } : {}),
        hoursAhead: values.hoursAhead,
      }),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      onSuccess?.(result);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Trigger Appointment Reminders"
      description="Dispatch reminders for upcoming confirmed appointments within the selected window."
    >
      <form
        onSubmit={handleSubmit((v) => {
          setServerError(null);
          mutation.mutate(v);
        })}
        className="space-y-4"
      >
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            {serverError}
          </div>
        )}

        <FormSelect
          label={user?.role === 'ADMIN' ? 'Branch (Optional)' : 'Branch'}
          error={errors.branchId?.message}
          options={[
            ...(user?.role === 'ADMIN' ? [{ label: 'All branches', value: '' }] : []),
            ...branchOptions.map((b) => ({
              label: `${b.name} (${b.code})`,
              value: b.id,
            })),
          ]}
          {...register('branchId')}
        />

        <FormInput
          label="Hours Ahead"
          type="number"
          min={1}
          max={168}
          error={errors.hoursAhead?.message}
          hint="Between 1 and 168 hours (7 days)."
          {...register('hoursAhead')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Send reminders
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

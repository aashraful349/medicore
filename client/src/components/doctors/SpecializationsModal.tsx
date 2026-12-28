import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/forms/FormFields';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import {
  createSpecializationSchema,
  type CreateSpecializationFormValues,
} from '@/schemas/doctor.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { doctorsService } from '@/services/doctors.service';

export function SpecializationsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const specsQuery = useQuery({
    queryKey: ['specializations', 'all'],
    queryFn: () => doctorsService.listSpecializations(true),
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateSpecializationFormValues>({
    resolver: zodResolver(createSpecializationSchema),
    defaultValues: { code: '', name: '', description: '' },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateSpecializationFormValues) =>
      doctorsService.createSpecialization({
        code: values.code,
        name: values.name,
        ...(values.description ? { description: values.description } : {}),
      }),
    onSuccess: async () => {
      reset();
      setServerError(null);
      await queryClient.invalidateQueries({ queryKey: ['specializations'] });
    },
    onError: (err) => setServerError(getApiErrorMessage(err, 'Failed to create specialization')),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      doctorsService.updateSpecialization(id, { isActive }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['specializations'] });
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Manage Specializations"
      description="Create and activate/deactivate medical specializations."
    >
      <div className="space-y-5">
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {serverError}
          </div>
        )}

        <form
          onSubmit={handleSubmit((values) => createMutation.mutate(values))}
          className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
          noValidate
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="Code"
              placeholder="DERM"
              error={errors.code?.message}
              {...register('code')}
            />
            <FormInput
              label="Specialization Name"
              placeholder="Dermatology"
              error={errors.name?.message}
              {...register('name')}
            />
          </div>
          <FormInput
            label="Description (optional)"
            error={errors.description?.message}
            {...register('description')}
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" isLoading={createMutation.isPending}>
              Add specialization
            </Button>
          </div>
        </form>

        <div className="max-h-60 space-y-2 overflow-y-auto">
          {(specsQuery.data ?? []).map((spec) => (
            <div
              key={spec.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <div>
                <span className="font-medium text-slate-900">{spec.name}</span>{' '}
                <Badge tone="neutral">{spec.code}</Badge>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  toggleMutation.mutate({ id: spec.id, isActive: !spec.isActive })
                }
              >
                {spec.isActive ? 'Deactivate' : 'Activate'}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

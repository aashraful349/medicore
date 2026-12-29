import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { registerSchema, type RegisterFormValues } from '@/schemas/auth.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { ROLE_DEFAULT_ROUTES } from '@/types/auth.types';

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      dateOfBirth: '',
      gender: 'PREFER_NOT_TO_SAY',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const user = await registerAccount({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone || undefined,
        dateOfBirth: values.dateOfBirth,
        gender: values.gender,
        password: values.password,
      });
      navigate(ROLE_DEFAULT_ROUTES[user.role], { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Could not complete registration'));
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Patient registration
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Create your centralized MediCore patient profile.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

        <FormInput
          label="Email address"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />

        <FormInput
          label="Phone number (optional)"
          type="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
        </div>

        <FormInput
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="Minimum 8 characters with uppercase, lowercase, and a number."
          error={errors.password?.message}
          {...register('password')}
        />

        <FormInput
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" size="lg" isLoading={isSubmitting} className="mt-1 w-full">
          <span>Create account</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-teal-700 transition-colors hover:text-teal-800"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}

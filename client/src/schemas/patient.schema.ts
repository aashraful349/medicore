import { z } from 'zod';

const BLOOD_GROUPS = [
  'A_POSITIVE',
  'A_NEGATIVE',
  'B_POSITIVE',
  'B_NEGATIVE',
  'AB_POSITIVE',
  'AB_NEGATIVE',
  'O_POSITIVE',
  'O_NEGATIVE',
] as const;

const GENDERS = ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'] as const;

export const patientFormSchema = z.object({
  registeredBranchId: z.string().uuid('Invalid branch').optional().or(z.literal('')),
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  dateOfBirth: z
    .string()
    .min(1, 'Date of birth is required')
    .refine((val) => new Date(val) < new Date(), 'Date of birth must be in the past'),
  gender: z.enum(GENDERS),
  bloodGroup: z.enum(BLOOD_GROUPS).optional().or(z.literal('')),
  phone: z.string().trim().min(6, 'Phone must be at least 6 characters').max(32),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  address: z.string().trim().max(1000).optional().or(z.literal('')),
  emergencyContactName: z.string().trim().max(150).optional().or(z.literal('')),
  emergencyContactPhone: z
    .string()
    .trim()
    .min(6, 'Emergency phone must be at least 6 characters')
    .max(32)
    .optional()
    .or(z.literal('')),
  allergies: z.string().trim().max(2000).optional().or(z.literal('')),
  chronicConditions: z.string().trim().max(2000).optional().or(z.literal('')),
  isActive: z.boolean().optional(),
});

export type PatientFormValues = z.infer<typeof patientFormSchema>;

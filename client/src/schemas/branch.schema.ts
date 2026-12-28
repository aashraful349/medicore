import { z } from 'zod';

export const branchFormSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Branch code must be at least 2 characters')
    .max(32, 'Branch code cannot exceed 32 characters')
    .regex(/^[A-Z0-9-]+$/, 'Only uppercase letters, digits, and hyphens are allowed'),
  name: z.string().trim().min(2, 'Branch name must be at least 2 characters').max(150),
  addressLine1: z.string().trim().min(2, 'Address line 1 is required').max(255),
  addressLine2: z.string().trim().max(255).optional().or(z.literal('')),
  city: z.string().trim().min(1, 'City is required').max(100),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  postalCode: z.string().trim().max(20).optional().or(z.literal('')),
  country: z.string().trim().min(2, 'Country code is required').max(64),
  phone: z.string().trim().min(6, 'Phone must be at least 6 characters').max(32),
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')),
  timezone: z.string().trim().min(1, 'Timezone is required').max(64),
  isActive: z.boolean().optional(),
});

export type BranchFormValues = z.infer<typeof branchFormSchema>;

export const assignUserBranchSchema = z.object({
  userId: z.string().uuid('Must be a valid user UUID'),
  isPrimary: z.boolean(),
});

export type AssignUserBranchValues = z.infer<typeof assignUserBranchSchema>;

import { z } from 'zod';

export const branchIdParamSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
});

export const branchUserParamsSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  userId: z.string().uuid('Invalid user ID'),
});

export const listBranchesQuerySchema = z.object({
  search: z.string().trim().optional(),
  city: z.string().trim().optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createBranchSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Branch code must be at least 2 characters')
    .max(32)
    .regex(/^[A-Z0-9-]+$/, 'Branch code may only contain uppercase letters, digits, and hyphens'),
  name: z.string().trim().min(2).max(150),
  addressLine1: z.string().trim().min(2).max(255),
  addressLine2: z.string().trim().max(255).optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  country: z.string().trim().min(2).max(64).default('US'),
  phone: z.string().trim().min(6).max(32),
  email: z.string().trim().toLowerCase().email().optional(),
  timezone: z.string().trim().min(1).max(64).default('UTC'),
  openingHours: z.record(z.string(), z.string()).optional(),
});

export const updateBranchSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    addressLine1: z.string().trim().min(2).max(255).optional(),
    addressLine2: z.string().trim().max(255).nullable().optional(),
    city: z.string().trim().min(1).max(100).optional(),
    state: z.string().trim().max(100).nullable().optional(),
    postalCode: z.string().trim().max(20).nullable().optional(),
    country: z.string().trim().min(2).max(64).optional(),
    phone: z.string().trim().min(6).max(32).optional(),
    email: z.string().trim().toLowerCase().email().nullable().optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    openingHours: z.record(z.string(), z.string()).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const assignUserBranchSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  isPrimary: z.boolean().default(false),
});

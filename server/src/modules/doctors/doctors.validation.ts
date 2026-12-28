import { AppointmentStatus } from '@prisma/client';
import { z } from 'zod';

const timeFormatSchema = z
  .string()
  .trim()
  .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Time must be in HH:mm 24-hour format');

const decimalStringSchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), 'Must be a valid non-negative monetary amount');

export const doctorIdParamSchema = z.object({
  doctorId: z.string().uuid('Invalid doctor ID'),
});

export const specializationIdParamSchema = z.object({
  specializationId: z.string().uuid('Invalid specialization ID'),
});

export const doctorBranchParamsSchema = z.object({
  doctorId: z.string().uuid('Invalid doctor ID'),
  branchId: z.string().uuid('Invalid branch ID'),
});

export const doctorScheduleParamsSchema = z.object({
  doctorId: z.string().uuid('Invalid doctor ID'),
  scheduleId: z.string().uuid('Invalid schedule ID'),
});

export const createSpecializationSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, 'Code may only contain uppercase letters, digits, underscores, and hyphens'),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
});

export const updateSpecializationSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field must be provided' });

export const createDoctorSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  licenseNumber: z.string().trim().min(3).max(64),
  qualification: z.string().trim().min(2).max(255),
  bio: z.string().trim().max(3000).optional(),
  yearsExperience: z.coerce.number().int().min(0).max(80).default(0),
  consultationFee: decimalStringSchema,
  specializationIds: z.array(z.string().uuid()).min(1, 'At least one specialization is required'),
  primarySpecializationId: z.string().uuid().optional(),
  branchAssignments: z
    .array(
      z.object({
        branchId: z.string().uuid(),
        roomNumber: z.string().trim().max(32).optional(),
        consultationFee: decimalStringSchema.optional(),
      }),
    )
    .optional(),
});

export const updateDoctorSchema = z
  .object({
    qualification: z.string().trim().min(2).max(255).optional(),
    bio: z.string().trim().max(3000).nullable().optional(),
    yearsExperience: z.coerce.number().int().min(0).max(80).optional(),
    consultationFee: decimalStringSchema.optional(),
    isActive: z.boolean().optional(),
    specializationIds: z.array(z.string().uuid()).min(1).optional(),
    primarySpecializationId: z.string().uuid().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field must be provided' });

export const assignDoctorBranchSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  roomNumber: z.string().trim().max(32).optional(),
  consultationFee: decimalStringSchema.optional(),
});

export const createDoctorScheduleSchema = z
  .object({
    branchId: z.string().uuid('Invalid branch ID'),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: timeFormatSchema,
    endTime: timeFormatSchema,
    slotDurationMinutes: z.coerce.number().int().min(5).max(180).default(15),
    roomNumber: z.string().trim().max(32).optional(),
    effectiveFrom: z.coerce.date().optional(),
    effectiveTo: z.coerce.date().optional(),
  })
  .refine((d) => d.startTime < d.endTime, {
    message: 'startTime must be earlier than endTime',
    path: ['endTime'],
  });

export const updateDoctorScheduleSchema = z
  .object({
    startTime: timeFormatSchema.optional(),
    endTime: timeFormatSchema.optional(),
    slotDurationMinutes: z.coerce.number().int().min(5).max(180).optional(),
    roomNumber: z.string().trim().max(32).nullable().optional(),
    effectiveFrom: z.coerce.date().nullable().optional(),
    effectiveTo: z.coerce.date().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field must be provided' });

export const listDoctorsQuerySchema = z.object({
  search: z.string().trim().optional(),
  branchId: z.string().uuid().optional(),
  specializationId: z.string().uuid().optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const doctorAvailabilityQuerySchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
});

export const doctorAppointmentsQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  status: z.nativeEnum(AppointmentStatus).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

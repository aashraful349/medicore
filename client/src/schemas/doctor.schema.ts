import { z } from 'zod';

const timeFormatSchema = z
  .string()
  .trim()
  .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Use HH:mm 24-hour format (e.g. 09:00)');

const moneySchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid non-negative amount (e.g. 150.00)');

export const createSpecializationSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Code must be at least 2 characters')
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, 'Uppercase letters, digits, _ and - only'),
  name: z.string().trim().min(2, 'Name is required').max(120),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type CreateSpecializationFormValues = z.infer<typeof createSpecializationSchema>;

export const doctorFormSchema = z.object({
  userId: z.string().uuid('Valid DOCTOR user UUID is required').optional().or(z.literal('')),
  licenseNumber: z.string().trim().min(3, 'License number is required').max(64).optional().or(z.literal('')),
  qualification: z.string().trim().min(2, 'Qualification is required').max(255),
  bio: z.string().trim().max(3000).optional().or(z.literal('')),
  yearsExperience: z.coerce.number().int().min(0).max(80),
  consultationFee: moneySchema,
  specializationIds: z.array(z.string().uuid()).min(1, 'Select at least one specialization'),
  primarySpecializationId: z.string().uuid().optional().or(z.literal('')),
  isActive: z.boolean().optional(),
});

export type DoctorFormValues = z.infer<typeof doctorFormSchema>;

export const assignDoctorBranchSchema = z.object({
  branchId: z.string().uuid('Select a valid branch'),
  roomNumber: z.string().trim().max(32).optional().or(z.literal('')),
  consultationFee: moneySchema.optional().or(z.literal('')),
});

export type AssignDoctorBranchFormValues = z.infer<typeof assignDoctorBranchSchema>;

export const doctorScheduleSchema = z
  .object({
    branchId: z.string().uuid('Select a valid branch'),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: timeFormatSchema,
    endTime: timeFormatSchema,
    slotDurationMinutes: z.coerce.number().int().min(5).max(180),
    roomNumber: z.string().trim().max(32).optional().or(z.literal('')),
    isActive: z.boolean().optional(),
  })
  .refine((d) => d.startTime < d.endTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

export type DoctorScheduleFormValues = z.infer<typeof doctorScheduleSchema>;

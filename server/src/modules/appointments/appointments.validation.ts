import { AppointmentStatus, AppointmentType } from '@prisma/client';
import { z } from 'zod';

export const appointmentIdParamSchema = z.object({
  appointmentId: z.string().uuid('Invalid appointment ID'),
});

export const byPatientParamSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
});

export const byDoctorParamSchema = z.object({
  doctorId: z.string().uuid('Invalid doctor ID'),
});

export const byBranchParamSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
});

export const byDateParamSchema = z.object({
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
});

export const bookAppointmentSchema = z
  .object({
    patientId: z.string().uuid('Invalid patient ID').optional(),
    doctorId: z.string().uuid('Invalid doctor ID'),
    branchId: z.string().uuid('Invalid branch ID'),
    scheduleId: z.string().uuid('Invalid schedule ID').optional(),
    scheduledStartAt: z.coerce.date(),
    scheduledEndAt: z.coerce.date(),
    type: z.nativeEnum(AppointmentType).default(AppointmentType.IN_PERSON),
    reason: z.string().trim().max(1000).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((d) => d.scheduledEndAt > d.scheduledStartAt, {
    message: 'scheduledEndAt must be after scheduledStartAt',
    path: ['scheduledEndAt'],
  });

export const rescheduleAppointmentSchema = z
  .object({
    scheduledStartAt: z.coerce.date(),
    scheduledEndAt: z.coerce.date(),
    branchId: z.string().uuid('Invalid branch ID').optional(),
    scheduleId: z.string().uuid('Invalid schedule ID').optional(),
    reason: z.string().trim().max(1000).optional(),
  })
  .refine((d) => d.scheduledEndAt > d.scheduledStartAt, {
    message: 'scheduledEndAt must be after scheduledStartAt',
    path: ['scheduledEndAt'],
  });

export const cancelAppointmentSchema = z.object({
  cancellationReason: z.string().trim().min(3, 'Cancellation reason is required').max(1000),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
  notes: z.string().trim().max(2000).optional(),
});

export const listAppointmentsQuerySchema = z.object({
  patientId: z.string().uuid().optional(),
  doctorId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  status: z.nativeEnum(AppointmentStatus).optional(),
  type: z.nativeEnum(AppointmentType).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

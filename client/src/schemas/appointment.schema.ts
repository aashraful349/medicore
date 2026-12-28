import { z } from 'zod';

export const bookAppointmentSchema = z.object({
  patientId: z.string().uuid('Select a valid patient').optional().or(z.literal('')),
  branchId: z.string().uuid('Select a branch'),
  doctorId: z.string().uuid('Select a doctor'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  slotKey: z.string().min(1, 'Select an available time slot'),
  type: z.enum(['IN_PERSON', 'FOLLOW_UP', 'TELECONSULTATION', 'DIAGNOSTIC_REFERRAL']),
  reason: z.string().trim().max(1000, 'Reason cannot exceed 1000 characters').optional().or(z.literal('')),
  notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional().or(z.literal('')),
});

export type BookAppointmentFormValues = z.infer<typeof bookAppointmentSchema>;

export const rescheduleAppointmentSchema = z.object({
  branchId: z.string().uuid('Select a branch'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  slotKey: z.string().min(1, 'Select an available time slot'),
  reason: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type RescheduleAppointmentFormValues = z.infer<typeof rescheduleAppointmentSchema>;

export const cancelAppointmentSchema = z.object({
  cancellationReason: z
    .string()
    .trim()
    .min(3, 'Please provide a cancellation reason (at least 3 characters)')
    .max(1000),
});

export type CancelAppointmentFormValues = z.infer<typeof cancelAppointmentSchema>;

export const updateAppointmentStatusSchema = z.object({
  status: z.enum([
    'PENDING',
    'CONFIRMED',
    'CHECKED_IN',
    'IN_CONSULTATION',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW',
  ]),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export type UpdateAppointmentStatusFormValues = z.infer<typeof updateAppointmentStatusSchema>;

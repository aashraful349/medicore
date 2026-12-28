import { z } from 'zod';

export const createQueueEntrySchema = z.object({
  branchId: z.string().uuid('Select a branch'),
  patientId: z.string().uuid('Select a patient'),
  queueType: z.enum(['CONSULTATION', 'DIAGNOSTIC', 'PHARMACY', 'BILLING']),
  priority: z.enum(['NORMAL', 'URGENT', 'EMERGENCY']),
  doctorId: z.string().uuid('Invalid doctor').optional().or(z.literal('')),
  appointmentId: z.string().uuid('Invalid appointment ID').optional().or(z.literal('')),
  roomNumber: z.string().trim().max(32).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type CreateQueueEntryFormValues = z.infer<typeof createQueueEntrySchema>;

export const assignQueueDoctorSchema = z.object({
  doctorId: z.string().uuid('Select a doctor'),
  roomNumber: z.string().trim().max(32).optional().or(z.literal('')),
});

export type AssignQueueDoctorFormValues = z.infer<typeof assignQueueDoctorSchema>;

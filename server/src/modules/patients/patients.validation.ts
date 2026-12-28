import { AppointmentStatus, BloodGroup, Gender } from '@prisma/client';
import { z } from 'zod';

export const patientIdParamSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
});

export const createPatientSchema = z.object({
  userId: z.string().uuid('Invalid user ID').optional(),
  registeredBranchId: z.string().uuid('Invalid branch ID').optional(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  dateOfBirth: z.coerce.date().refine((d) => d < new Date(), 'Date of birth must be in the past'),
  gender: z.nativeEnum(Gender),
  bloodGroup: z.nativeEnum(BloodGroup).optional(),
  phone: z.string().trim().min(6).max(32),
  email: z.string().trim().toLowerCase().email().optional(),
  address: z.string().trim().max(1000).optional(),
  emergencyContactName: z.string().trim().max(150).optional(),
  emergencyContactPhone: z.string().trim().min(6).max(32).optional(),
  allergies: z.string().trim().max(2000).optional(),
  chronicConditions: z.string().trim().max(2000).optional(),
});

export const updatePatientSchema = z
  .object({
    registeredBranchId: z.string().uuid('Invalid branch ID').nullable().optional(),
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    dateOfBirth: z.coerce.date().refine((d) => d < new Date(), 'Date of birth must be in the past').optional(),
    gender: z.nativeEnum(Gender).optional(),
    bloodGroup: z.nativeEnum(BloodGroup).nullable().optional(),
    phone: z.string().trim().min(6).max(32).optional(),
    email: z.string().trim().toLowerCase().email().nullable().optional(),
    address: z.string().trim().max(1000).nullable().optional(),
    emergencyContactName: z.string().trim().max(150).nullable().optional(),
    emergencyContactPhone: z.string().trim().min(6).max(32).nullable().optional(),
    allergies: z.string().trim().max(2000).nullable().optional(),
    chronicConditions: z.string().trim().max(2000).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const searchPatientsQuerySchema = z.object({
  search: z.string().trim().optional(),
  patientCode: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  branchId: z.string().uuid('Invalid branch ID').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const patientAppointmentsQuerySchema = z.object({
  status: z.nativeEnum(AppointmentStatus).optional(),
  branchId: z.string().uuid('Invalid branch ID').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

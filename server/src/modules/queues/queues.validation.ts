import { QueuePriority, QueueStatus, QueueType } from '@prisma/client';
import { z } from 'zod';

const dateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

/**
 * Accepts both the Prisma `IN_SERVICE` enum value and the `IN_PROGRESS` alias.
 */
const queueStatusInputSchema = z.preprocess(
  (val) => (val === 'IN_PROGRESS' ? QueueStatus.IN_SERVICE : val),
  z.nativeEnum(QueueStatus),
);

export const queueEntryIdParamSchema = z.object({
  queueEntryId: z.string().uuid('Invalid queue entry ID'),
});

export const patientIdParamSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
});

export const createQueueEntrySchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  patientId: z.string().uuid('Invalid patient ID'),
  queueType: z.nativeEnum(QueueType).default(QueueType.CONSULTATION),
  priority: z.nativeEnum(QueuePriority).default(QueuePriority.NORMAL),
  doctorId: z.string().uuid('Invalid doctor ID').optional(),
  appointmentId: z.string().uuid('Invalid appointment ID').optional(),
  testOrderId: z.string().uuid('Invalid test order ID').optional(),
  queueDate: dateOnlySchema.optional(),
  roomNumber: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const assignDoctorQueueSchema = z.object({
  doctorId: z.string().uuid('Invalid doctor ID'),
  roomNumber: z.string().trim().max(32).optional(),
});

export const callNextQueueSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  queueType: z.nativeEnum(QueueType).default(QueueType.CONSULTATION),
  doctorId: z.string().uuid('Invalid doctor ID').optional(),
  queueDate: dateOnlySchema.optional(),
  roomNumber: z.string().trim().max(32).optional(),
});

export const updateQueueStatusSchema = z.object({
  status: queueStatusInputSchema,
  notes: z.string().trim().max(1000).optional(),
  roomNumber: z.string().trim().max(32).optional(),
});

export const queueSnapshotQuerySchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  queueType: z.nativeEnum(QueueType).optional(),
  doctorId: z.string().uuid('Invalid doctor ID').optional(),
  status: queueStatusInputSchema.optional(),
  queueDate: dateOnlySchema.optional(),
});

export const patientQueuePositionQuerySchema = z.object({
  branchId: z.string().uuid('Invalid branch ID').optional(),
  queueDate: dateOnlySchema.optional(),
});

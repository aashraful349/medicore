import { AuditAction } from '@prisma/client';
import { z } from 'zod';

export const auditLogIdParamSchema = z.object({
  auditLogId: z.string().uuid('Invalid audit log ID'),
});

export const listAuditLogsQuerySchema = z.object({
  actorId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  action: z.nativeEnum(AuditAction).optional(),
  entityType: z.string().trim().max(64).optional(),
  entityId: z.string().trim().max(64).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

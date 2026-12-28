import { NotificationType } from '@prisma/client';
import { z } from 'zod';

export const notificationIdParamSchema = z.object({
  notificationId: z.string().uuid('Invalid notification ID'),
});

export const listNotificationsQuerySchema = z.object({
  isRead: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  type: z.nativeEnum(NotificationType).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const triggerRemindersSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID').optional(),
  hoursAhead: z.coerce.number().int().min(1).max(168).default(24),
});

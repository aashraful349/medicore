import type { NotificationChannel, NotificationType } from '@prisma/client';

export interface CreateNotificationInput {
  userId: string;
  branchId?: string | undefined;
  type: NotificationType;
  channel?: NotificationChannel | undefined;
  title: string;
  message: string;
  entityType?: string | undefined;
  entityId?: string | undefined;
  metadata?: Record<string, unknown> | undefined;
  simulateEmail?: boolean | undefined;
  recipientEmail?: string | undefined;
}

export interface ListNotificationsQuery {
  isRead?: boolean | undefined;
  type?: NotificationType | undefined;
  page: number;
  limit: number;
}

export interface TriggerAppointmentRemindersInput {
  branchId?: string | undefined;
  hoursAhead: number;
}

export interface NotificationActorContext {
  userId: string;
  role: string;
}

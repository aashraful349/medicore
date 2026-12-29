import { NotificationChannel, NotificationType, RoleName } from '@prisma/client';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { emitUserNotification } from '../../config/socket';
import { AppError } from '../../utils/app-error';
import {
  notificationRepository,
  type NotificationRepository,
} from './notifications.repository';
import type {
  CreateNotificationInput,
  ListNotificationsQuery,
  NotificationActorContext,
  TriggerAppointmentRemindersInput,
} from './notifications.types';

export class NotificationService {
  constructor(private readonly repository: NotificationRepository = notificationRepository) {}

  /**
   * Persists a notification in PostgreSQL, simulates email delivery in non-production
   * if requested, and emits the real-time Socket.IO event ONLY after DB persistence commits.
   */
  async createAndDispatch(input: CreateNotificationInput) {
    const saved = await this.repository.create(input);

    if (input.simulateEmail && !env.IS_PRODUCTION) {
      logger.info(
        {
          notificationId: saved.id,
          userId: saved.userId,
          recipientEmail: input.recipientEmail ?? '[user-email]',
          subject: saved.title,
        },
        'Simulated email notification delivered (development mode)',
      );
    }

    emitUserNotification(saved.userId, {
      id: saved.id,
      userId: saved.userId,
      branchId: saved.branchId,
      type: saved.type,
      title: saved.title,
      message: saved.message,
      entityType: saved.entityType,
      entityId: saved.entityId,
      createdAt: saved.createdAt.toISOString(),
    });

    return saved;
  }

  /**
   * Emits a Socket.IO notification event for a record already persisted inside
   * a committed domain transaction (e.g., report published or payment received).
   */
  dispatchCommittedNotification(saved: {
    id: string;
    userId: string;
    branchId: string | null;
    type: string;
    title: string;
    message: string;
    entityType: string | null;
    entityId: string | null;
    createdAt: Date;
  }): void {
    emitUserNotification(saved.userId, {
      id: saved.id,
      userId: saved.userId,
      branchId: saved.branchId,
      type: saved.type,
      title: saved.title,
      message: saved.message,
      entityType: saved.entityType,
      entityId: saved.entityId,
      createdAt: saved.createdAt.toISOString(),
    });
  }

  async listMyNotifications(userId: string, query: ListNotificationsQuery) {
    const { items, total, unreadCount } = await this.repository.listForUser(userId, query);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        unreadCount,
      },
    };
  }

  async markAsRead(notificationId: string, userId: string) {
    const existing = await this.repository.findById(notificationId);
    if (!existing) {
      throw AppError.notFound('Notification not found');
    }
    if (existing.userId !== userId) {
      throw AppError.forbidden('You can only update your own notifications');
    }
    if (existing.isRead) {
      return existing;
    }

    return this.repository.markAsRead(notificationId);
  }

  async markAllAsRead(userId: string) {
    const result = await this.repository.markAllAsRead(userId);
    return { updatedCount: result.count };
  }

  async triggerAppointmentReminders(
    input: TriggerAppointmentRemindersInput,
    actor: NotificationActorContext,
  ) {
    if (actor.role !== RoleName.ADMIN) {
      if (!input.branchId) {
        throw AppError.badRequest('branchId is required for non-admin staff');
      }
      const allowed = await this.repository.hasBranchAccess(actor.userId, input.branchId);
      if (!allowed) {
        throw AppError.forbidden('You do not have access to this branch');
      }
    }

    const from = new Date();
    const to = new Date(from.getTime() + input.hoursAhead * 3_600_000);

    const appointments = await this.repository.findUpcomingAppointmentsForReminders({
      branchId: input.branchId,
      from,
      to,
    });

    let sentCount = 0;
    for (const appt of appointments) {
      if (!appt.patient.userId) continue;

      await this.createAndDispatch({
        userId: appt.patient.userId,
        branchId: appt.branchId,
        type: NotificationType.APPOINTMENT_REMINDER,
        channel: NotificationChannel.IN_APP,
        title: 'Upcoming Appointment Reminder',
        message: `Reminder: Appointment ${appt.appointmentNumber} with Dr. ${appt.doctor.user.firstName} ${appt.doctor.user.lastName} at ${appt.branch.name} starts at ${appt.scheduledStartAt.toISOString()}.`,
        entityType: 'Appointment',
        entityId: appt.id,
        simulateEmail: true,
        recipientEmail: appt.patient.email ?? undefined,
      });
      sentCount += 1;
    }

    return { remindersSent: sentCount };
  }
}

export const notificationService = new NotificationService();

import {
  AppointmentStatus,
  NotificationChannel,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../config/database';
import type { CreateNotificationInput, ListNotificationsQuery } from './notifications.types';

export class NotificationRepository {
  async hasBranchAccess(userId: string, branchId: string): Promise<boolean> {
    const access = await prisma.userBranchAccess.findUnique({
      where: { userId_branchId: { userId, branchId } },
      select: { revokedAt: true, branch: { select: { isActive: true } } },
    });
    return Boolean(access && access.revokedAt === null && access.branch.isActive);
  }

  async create(input: CreateNotificationInput) {
    const data: Prisma.NotificationUncheckedCreateInput = {
      userId: input.userId,
      type: input.type,
      channel: input.channel ?? NotificationChannel.IN_APP,
      title: input.title,
      message: input.message,
      sentAt: new Date(),
    };
    if (input.branchId !== undefined) data.branchId = input.branchId;
    if (input.entityType !== undefined) data.entityType = input.entityType;
    if (input.entityId !== undefined) data.entityId = input.entityId;
    if (input.metadata !== undefined) data.metadata = input.metadata as Prisma.InputJsonValue;

    return prisma.notification.create({ data });
  }

  async findById(id: string) {
    return prisma.notification.findUnique({ where: { id } });
  }

  async listForUser(userId: string, query: ListNotificationsQuery) {
    const where: Prisma.NotificationWhereInput = { userId };
    if (query.isRead !== undefined) where.isRead = query.isRead;
    if (query.type) where.type = query.type;

    const skip = (query.page - 1) * query.limit;
    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { items, total, unreadCount };
  }

  async markAsRead(id: string) {
    return prisma.notification.update({
      where: { id },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async markAllAsRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async findUpcomingAppointmentsForReminders(params: {
    branchId?: string | undefined;
    from: Date;
    to: Date;
  }) {
    return prisma.appointment.findMany({
      where: {
        ...(params.branchId ? { branchId: params.branchId } : {}),
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
        scheduledStartAt: { gte: params.from, lte: params.to },
        patient: { userId: { not: null }, deletedAt: null },
      },
      include: {
        patient: {
          select: { id: true, userId: true, firstName: true, lastName: true, email: true },
        },
        branch: { select: { id: true, name: true } },
        doctor: { select: { user: { select: { firstName: true, lastName: true } } } },
      },
    });
  }
}

export const notificationRepository = new NotificationRepository();

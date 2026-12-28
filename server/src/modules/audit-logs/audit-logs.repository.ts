import { AuditAction, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import type { ListAuditLogsQuery } from './audit-logs.types';

const auditLogInclude = {
  actor: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: { select: { name: true } },
    },
  },
  branch: {
    select: { id: true, code: true, name: true },
  },
} satisfies Prisma.AuditLogInclude;

export class AuditLogRepository {
  async findById(id: string) {
    return prisma.auditLog.findUnique({
      where: { id },
      include: auditLogInclude,
    });
  }

  async list(query: ListAuditLogsQuery) {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.actorId) where.actorId = query.actorId;
    if (query.branchId) where.branchId = query.branchId;
    if (query.action) where.action = query.action;
    if (query.entityType) where.entityType = query.entityType;
    if (query.entityId) where.entityId = query.entityId;
    if (query.fromDate || query.toDate) {
      where.createdAt = {
        ...(query.fromDate ? { gte: query.fromDate } : {}),
        ...(query.toDate ? { lte: query.toDate } : {}),
      };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: auditLogInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { items, total };
  }

  async create(params: {
    actorId?: string | undefined;
    branchId?: string | undefined;
    action: AuditAction;
    entityType: string;
    entityId?: string | undefined;
    description: string;
    oldValues?: Prisma.InputJsonValue | undefined;
    newValues?: Prisma.InputJsonValue | undefined;
    ipAddress?: string | undefined;
    userAgent?: string | undefined;
    requestId?: string | undefined;
  }) {
    const data: Prisma.AuditLogUncheckedCreateInput = {
      action: params.action,
      entityType: params.entityType,
      description: params.description,
    };
    if (params.actorId) data.actorId = params.actorId;
    if (params.branchId) data.branchId = params.branchId;
    if (params.entityId) data.entityId = params.entityId;
    if (params.oldValues !== undefined) data.oldValues = params.oldValues;
    if (params.newValues !== undefined) data.newValues = params.newValues;
    if (params.ipAddress) data.ipAddress = params.ipAddress;
    if (params.userAgent) data.userAgent = params.userAgent;
    if (params.requestId) data.requestId = params.requestId;

    return prisma.auditLog.create({ data });
  }
}

export const auditLogRepository = new AuditLogRepository();

import { AuditAction, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import type { CreateBranchInput, ListBranchesQuery, UpdateBranchInput } from './branches.types';

export class BranchRepository {
  async findById(id: string) {
    return prisma.branch.findUnique({
      where: { id },
    });
  }

  async findByCode(code: string) {
    return prisma.branch.findUnique({
      where: { code },
    });
  }

  async list(query: ListBranchesQuery) {
    const where: Prisma.BranchWhereInput = {};

    if (!query.includeInactive) {
      where.isActive = true;
    }
    if (query.city) {
      where.city = { contains: query.city, mode: 'insensitive' };
    }
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { city: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.branch.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: query.limit,
      }),
      prisma.branch.count({ where }),
    ]);

    return { items, total };
  }

  async create(input: CreateBranchInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.BranchCreateInput = {
        code: input.code,
        name: input.name,
        addressLine1: input.addressLine1,
        city: input.city,
        phone: input.phone,
        country: input.country ?? 'US',
        timezone: input.timezone ?? 'UTC',
      };

      if (input.addressLine2 !== undefined) data.addressLine2 = input.addressLine2;
      if (input.state !== undefined) data.state = input.state;
      if (input.postalCode !== undefined) data.postalCode = input.postalCode;
      if (input.email !== undefined) data.email = input.email;
      if (input.openingHours !== undefined) data.openingHours = input.openingHours;

      const branch = await tx.branch.create({ data });

      await tx.auditLog.create({
        data: {
          actorId,
          branchId: branch.id,
          action: AuditAction.CREATE,
          entityType: 'Branch',
          entityId: branch.id,
          description: `Created branch ${branch.code} (${branch.name}).`,
          newValues: { code: branch.code, name: branch.name, city: branch.city },
        },
      });

      return branch;
    });
  }

  async update(id: string, input: UpdateBranchInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.BranchUpdateInput = {};

      if (input.name !== undefined) data.name = input.name;
      if (input.addressLine1 !== undefined) data.addressLine1 = input.addressLine1;
      if (input.addressLine2 !== undefined) data.addressLine2 = input.addressLine2;
      if (input.city !== undefined) data.city = input.city;
      if (input.state !== undefined) data.state = input.state;
      if (input.postalCode !== undefined) data.postalCode = input.postalCode;
      if (input.country !== undefined) data.country = input.country;
      if (input.phone !== undefined) data.phone = input.phone;
      if (input.email !== undefined) data.email = input.email;
      if (input.timezone !== undefined) data.timezone = input.timezone;
      if (input.openingHours !== undefined) {
        data.openingHours = input.openingHours === null ? Prisma.JsonNull : input.openingHours;
      }
      if (input.isActive !== undefined) data.isActive = input.isActive;

      const updated = await tx.branch.update({
        where: { id },
        data,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          branchId: updated.id,
          action: AuditAction.UPDATE,
          entityType: 'Branch',
          entityId: updated.id,
          description: `Updated branch ${updated.code}.`,
          newValues: input as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async findUserById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, firstName: true, lastName: true, isActive: true, deletedAt: true },
    });
  }

  async listBranchUsers(branchId: string) {
    return prisma.userBranchAccess.findMany({
      where: { branchId, revokedAt: null },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
            role: { select: { name: true } },
          },
        },
      },
      orderBy: [{ isPrimary: 'desc' }, { grantedAt: 'asc' }],
    });
  }

  async assignUser(params: {
    branchId: string;
    userId: string;
    isPrimary: boolean;
    grantedById: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (params.isPrimary) {
        await tx.userBranchAccess.updateMany({
          where: { userId: params.userId, revokedAt: null },
          data: { isPrimary: false },
        });
      }

      const access = await tx.userBranchAccess.upsert({
        where: {
          userId_branchId: {
            userId: params.userId,
            branchId: params.branchId,
          },
        },
        update: {
          isPrimary: params.isPrimary,
          revokedAt: null,
          grantedById: params.grantedById,
          grantedAt: new Date(),
        },
        create: {
          userId: params.userId,
          branchId: params.branchId,
          isPrimary: params.isPrimary,
          grantedById: params.grantedById,
        },
        include: {
          user: {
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
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: params.grantedById,
          branchId: params.branchId,
          action: AuditAction.ACCESS_CHANGE,
          entityType: 'UserBranchAccess',
          entityId: access.id,
          description: `Granted branch access to user ${params.userId}.`,
          newValues: { userId: params.userId, branchId: params.branchId, isPrimary: params.isPrimary },
        },
      });

      return access;
    });
  }

  async revokeUser(branchId: string, userId: string, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.userBranchAccess.findUnique({
        where: { userId_branchId: { userId, branchId } },
      });

      if (!existing || existing.revokedAt !== null) {
        return null;
      }

      const revoked = await tx.userBranchAccess.update({
        where: { id: existing.id },
        data: { revokedAt: new Date(), isPrimary: false },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          branchId,
          action: AuditAction.ACCESS_CHANGE,
          entityType: 'UserBranchAccess',
          entityId: revoked.id,
          description: `Revoked branch access for user ${userId}.`,
        },
      });

      return revoked;
    });
  }
}

export const branchRepository = new BranchRepository();

import { AuditAction, Prisma, RoleName } from '@prisma/client';
import { prisma } from '../../config/database';
import type { RequestMetadata } from './auth.types';

const authUserInclude = {
  role: {
    select: { name: true },
  },
  patientProfile: {
    select: { id: true },
  },
  doctorProfile: {
    select: { id: true },
  },
  branchAccess: {
    where: {
      revokedAt: null,
      branch: { isActive: true },
    },
    select: {
      isPrimary: true,
      branch: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.UserInclude;

export type AuthUserRecord = Prisma.UserGetPayload<{
  include: typeof authUserInclude;
}>;

export class AuthRepository {
  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    return prisma.user.findUnique({
      where: { email },
      include: authUserInclude,
    });
  }

  async findUserByPhone(phone: string): Promise<{ id: string } | null> {
    return prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });
  }

  async findUserById(id: string): Promise<AuthUserRecord | null> {
    return prisma.user.findUnique({
      where: { id },
      include: authUserInclude,
    });
  }

  async findRoleByName(name: RoleName): Promise<{ id: string; name: RoleName } | null> {
    return prisma.role.findUnique({
      where: { name },
      select: { id: true, name: true },
    });
  }

  async findActiveBranchById(branchId: string): Promise<{ id: string } | null> {
    return prisma.branch.findFirst({
      where: { id: branchId, isActive: true },
      select: { id: true },
    });
  }

  async createPatientUser(params: {
    email: string;
    phone?: string | undefined;
    passwordHash: string;
    firstName: string;
    lastName: string;
    roleId: string;
    patientCode: string;
    dateOfBirth: Date;
    gender: Prisma.PatientCreateWithoutUserInput['gender'];
    registeredBranchId?: string | undefined;
  }): Promise<AuthUserRecord> {
    return prisma.$transaction(async (tx) => {
      const userData: Prisma.UserCreateInput = {
        email: params.email,
        passwordHash: params.passwordHash,
        firstName: params.firstName,
        lastName: params.lastName,
        role: { connect: { id: params.roleId } },
        isActive: true,
        patientProfile: {
          create: {
            patientCode: params.patientCode,
            firstName: params.firstName,
            lastName: params.lastName,
            dateOfBirth: params.dateOfBirth,
            gender: params.gender,
            phone: params.phone ?? 'UNPROVIDED',
            email: params.email,
            ...(params.registeredBranchId
              ? { registeredBranch: { connect: { id: params.registeredBranchId } } }
              : {}),
          },
        },
      };

      if (params.phone !== undefined) {
        userData.phone = params.phone;
      }

      return tx.user.create({
        data: userData,
        include: authUserInclude,
      });
    });
  }

  async updateLastLogin(userId: string): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    });
  }

  async createRefreshToken(params: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    metadata?: RequestMetadata;
  }) {
    const data: Prisma.RefreshTokenUncheckedCreateInput = {
      userId: params.userId,
      tokenHash: params.tokenHash,
      expiresAt: params.expiresAt,
    };
    if (params.metadata?.ipAddress) data.ipAddress = params.metadata.ipAddress;
    if (params.metadata?.userAgent) data.userAgent = params.metadata.userAgent;

    return prisma.refreshToken.create({ data });
  }

  async findRefreshTokenByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: authUserInclude,
        },
      },
    });
  }

  async rotateRefreshToken(params: {
    oldTokenId: string;
    userId: string;
    newTokenHash: string;
    newExpiresAt: Date;
    metadata?: RequestMetadata;
  }): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: {
          userId: params.userId,
          tokenHash: params.newTokenHash,
          expiresAt: params.newExpiresAt,
          ...(params.metadata?.ipAddress ? { ipAddress: params.metadata.ipAddress } : {}),
          ...(params.metadata?.userAgent ? { userAgent: params.metadata.userAgent } : {}),
        },
      });

      await tx.refreshToken.update({
        where: { id: params.oldTokenId },
        data: {
          revokedAt: new Date(),
          replacedByTokenId: created.id,
        },
      });
    });
  }

  async revokeRefreshTokenByHash(tokenHash: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async revokeAllUserRefreshTokens(userId: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async updatePasswordAndRevokeTokens(userId: string, passwordHash: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });

      await tx.refreshToken.updateMany({
        where: {
          userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    });
  }

  async writeAuditLog(params: {
    actorId?: string | undefined;
    action: AuditAction;
    entityType: string;
    entityId?: string | undefined;
    description: string;
    metadata?: RequestMetadata | undefined;
  }): Promise<void> {
    const data: Prisma.AuditLogUncheckedCreateInput = {
      action: params.action,
      entityType: params.entityType,
      description: params.description,
    };
    if (params.actorId) data.actorId = params.actorId;
    if (params.entityId) data.entityId = params.entityId;
    if (params.metadata?.ipAddress) data.ipAddress = params.metadata.ipAddress;
    if (params.metadata?.userAgent) data.userAgent = params.metadata.userAgent;
    if (params.metadata?.requestId) data.requestId = params.metadata.requestId;

    await prisma.auditLog.create({ data });
  }
}

export const authRepository = new AuthRepository();

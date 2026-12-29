import { randomBytes } from 'node:crypto';
import { AuditAction, RoleName } from '@prisma/client';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import {
  parseDurationToMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../../utils/password';
import { authRepository, type AuthRepository, type AuthUserRecord } from './auth.repository';
import type {
  AuthSessionResult,
  AuthUserDto,
  ForgotPasswordResult,
  LoginInput,
  RegisterInput,
  RequestMetadata,
  ResetPasswordInput,
} from './auth.types';

interface PasswordResetEntry {
  userId: string;
  expiresAt: Date;
}

const PASSWORD_RESET_TTL_MS = 15 * 60 * 1_000;

export class AuthService {
  private readonly resetTokenStore = new Map<string, PasswordResetEntry>();

  constructor(private readonly repository: AuthRepository = authRepository) {}

  private toUserDto(record: AuthUserRecord): AuthUserDto {
    return {
      id: record.id,
      email: record.email,
      phone: record.phone,
      firstName: record.firstName,
      lastName: record.lastName,
      role: record.role.name,
      isActive: record.isActive,
      emailVerifiedAt: record.emailVerifiedAt ? record.emailVerifiedAt.toISOString() : null,
      lastLoginAt: record.lastLoginAt ? record.lastLoginAt.toISOString() : null,
      patientId: record.patientProfile?.id ?? null,
      doctorId: record.doctorProfile?.id ?? null,
      branches: record.branchAccess.map((access) => ({
        branchId: access.branch.id,
        branchCode: access.branch.code,
        branchName: access.branch.name,
        isPrimary: access.isPrimary,
      })),
    };
  }

  private generatePatientCode(): string {
    const year = new Date().getUTCFullYear();
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    return `MC-P-${year}-${suffix}`;
  }

  private issueTokenPair(user: AuthUserRecord): {
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date;
  } {
    const payload = {
      sub: user.id,
      role: user.role.name,
      email: user.email,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    const refreshExpiresAt = new Date(Date.now() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN));

    return { accessToken, refreshToken, refreshExpiresAt };
  }

  async register(
    input: RegisterInput,
    metadata?: RequestMetadata,
  ): Promise<AuthSessionResult> {
    const existingEmail = await this.repository.findUserByEmail(input.email);
    if (existingEmail) {
      throw AppError.conflict('An account with this email already exists');
    }

    if (input.phone) {
      const existingPhone = await this.repository.findUserByPhone(input.phone);
      if (existingPhone) {
        throw AppError.conflict('An account with this phone number already exists');
      }
    }

    if (input.registeredBranchId) {
      const branch = await this.repository.findActiveBranchById(input.registeredBranchId);
      if (!branch) {
        throw AppError.badRequest('Selected branch does not exist or is inactive');
      }
    }

    // Public registration always assigns the PATIENT role regardless of client payload.
    const patientRole = await this.repository.findRoleByName(RoleName.PATIENT);
    if (!patientRole) {
      throw AppError.serviceUnavailable('PATIENT role is not configured');
    }

    const passwordHash = hashPassword(input.password);
    const user = await this.repository.createPatientUser({
      email: input.email,
      phone: input.phone,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      roleId: patientRole.id,
      patientCode: this.generatePatientCode(),
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
      registeredBranchId: input.registeredBranchId,
    });

    const { accessToken, refreshToken, refreshExpiresAt } = this.issueTokenPair(user);

    await this.repository.createRefreshToken({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiresAt,
      ...(metadata ? { metadata } : {}),
    });

    await this.repository.writeAuditLog({
      actorId: user.id,
      action: AuditAction.CREATE,
      entityType: 'User',
      entityId: user.id,
      description: 'Patient self-registration completed.',
      metadata,
    });

    return {
      user: this.toUserDto(user),
      accessToken,
      refreshToken,
    };
  }

  async login(
    input: LoginInput,
    metadata?: RequestMetadata,
  ): Promise<AuthSessionResult> {
    const user = await this.repository.findUserByEmail(input.email);
    if (!user || user.deletedAt !== null) {
      throw AppError.unauthorized('Invalid email or password');
    }

    if (!user.isActive) {
      throw AppError.forbidden('Your account has been deactivated');
    }

    const passwordMatches = verifyPassword(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const { accessToken, refreshToken, refreshExpiresAt } = this.issueTokenPair(user);

    await this.repository.createRefreshToken({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiresAt,
      ...(metadata ? { metadata } : {}),
    });

    await this.repository.updateLastLogin(user.id);

    await this.repository.writeAuditLog({
      actorId: user.id,
      action: AuditAction.LOGIN,
      entityType: 'User',
      entityId: user.id,
      description: 'User logged in successfully.',
      metadata,
    });

    return {
      user: this.toUserDto(user),
      accessToken,
      refreshToken,
    };
  }

  async refresh(
    refreshTokenRaw: string | undefined,
    metadata?: RequestMetadata,
  ): Promise<AuthSessionResult> {
    if (!refreshTokenRaw) {
      throw AppError.unauthorized('Refresh token is required');
    }

    verifyRefreshToken(refreshTokenRaw);

    const tokenHash = hashToken(refreshTokenRaw);
    const storedToken = await this.repository.findRefreshTokenByHash(tokenHash);

    if (!storedToken) {
      throw AppError.unauthorized('Invalid or revoked refresh token');
    }

    // Reuse detection: a previously rotated/revoked token was replayed.
    if (storedToken.revokedAt !== null) {
      await this.repository.revokeAllUserRefreshTokens(storedToken.userId);
      await this.repository.writeAuditLog({
        actorId: storedToken.userId,
        action: AuditAction.TOKEN_REFRESH,
        entityType: 'RefreshToken',
        entityId: storedToken.id,
        description: 'Refresh token reuse detected; all active sessions revoked.',
        metadata,
      });
      throw AppError.unauthorized('Refresh token reuse detected. Please log in again.');
    }

    if (storedToken.expiresAt <= new Date()) {
      throw AppError.unauthorized('Refresh token has expired');
    }

    const { user } = storedToken;
    if (!user.isActive || user.deletedAt !== null) {
      throw AppError.unauthorized('User account is inactive');
    }

    const { accessToken, refreshToken, refreshExpiresAt } = this.issueTokenPair(user);

    await this.repository.rotateRefreshToken({
      oldTokenId: storedToken.id,
      userId: user.id,
      newTokenHash: hashToken(refreshToken),
      newExpiresAt: refreshExpiresAt,
      ...(metadata ? { metadata } : {}),
    });

    await this.repository.writeAuditLog({
      actorId: user.id,
      action: AuditAction.TOKEN_REFRESH,
      entityType: 'RefreshToken',
      entityId: storedToken.id,
      description: 'Refresh token rotated.',
      metadata,
    });

    return {
      user: this.toUserDto(user),
      accessToken,
      refreshToken,
    };
  }

  async logout(
    refreshTokenRaw: string | undefined,
    actorId?: string,
    metadata?: RequestMetadata,
  ): Promise<void> {
    if (refreshTokenRaw) {
      await this.repository.revokeRefreshTokenByHash(hashToken(refreshTokenRaw));
    }

    if (actorId) {
      await this.repository.writeAuditLog({
        actorId,
        action: AuditAction.LOGOUT,
        entityType: 'User',
        entityId: actorId,
        description: 'User logged out.',
        metadata,
      });
    }
  }

  async logoutAll(userId: string, metadata?: RequestMetadata): Promise<void> {
    await this.repository.revokeAllUserRefreshTokens(userId);
    await this.repository.writeAuditLog({
      actorId: userId,
      action: AuditAction.LOGOUT,
      entityType: 'User',
      entityId: userId,
      description: 'All active sessions revoked.',
      metadata,
    });
  }

  async forgotPassword(
    email: string,
    metadata?: RequestMetadata,
  ): Promise<ForgotPasswordResult> {
    const genericMessage =
      'If an account with that email exists, password reset instructions have been generated.';

    const user = await this.repository.findUserByEmail(email);
    if (!user || !user.isActive || user.deletedAt !== null) {
      return { message: genericMessage };
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken);
    this.resetTokenStore.set(tokenHash, {
      userId: user.id,
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    });

    logger.info({ userId: user.id }, 'Simulated password reset token generated');

    await this.repository.writeAuditLog({
      actorId: user.id,
      action: AuditAction.UPDATE,
      entityType: 'User',
      entityId: user.id,
      description: 'Password reset requested (development simulation).',
      metadata,
    });

    if (!env.IS_PRODUCTION) {
      return {
        message: genericMessage,
        devResetToken: rawToken,
      };
    }

    return { message: genericMessage };
  }

  async resetPassword(
    input: ResetPasswordInput,
    metadata?: RequestMetadata,
  ): Promise<void> {
    const tokenHash = hashToken(input.token);
    const entry = this.resetTokenStore.get(tokenHash);

    if (!entry || entry.expiresAt <= new Date()) {
      this.resetTokenStore.delete(tokenHash);
      throw AppError.badRequest('Invalid or expired password reset token');
    }

    this.resetTokenStore.delete(tokenHash);

    const passwordHash = hashPassword(input.newPassword);
    await this.repository.updatePasswordAndRevokeTokens(entry.userId, passwordHash);

    await this.repository.writeAuditLog({
      actorId: entry.userId,
      action: AuditAction.UPDATE,
      entityType: 'User',
      entityId: entry.userId,
      description: 'Password reset completed and active sessions revoked.',
      metadata,
    });
  }

  async getCurrentUser(userId: string): Promise<AuthUserDto> {
    const user = await this.repository.findUserById(userId);
    if (!user || !user.isActive || user.deletedAt !== null) {
      throw AppError.unauthorized('User account not found or inactive');
    }

    return this.toUserDto(user);
  }
}

export const authService = new AuthService();

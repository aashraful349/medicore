import type { Gender, RoleName } from '@prisma/client';

export interface AuthBranchAccessDto {
  branchId: string;
  branchCode: string;
  branchName: string;
  isPrimary: boolean;
}

export interface AuthUserDto {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  role: RoleName;
  isActive: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  patientId: string | null;
  doctorId: string | null;
  branches: AuthBranchAccessDto[];
}

export interface AuthSessionResult {
  user: AuthUserDto;
  accessToken: string;
  refreshToken: string;
}

export interface RequestMetadata {
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string | undefined;
  dateOfBirth: Date;
  gender: Gender;
  registeredBranchId?: string | undefined;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
}

export interface ForgotPasswordResult {
  message: string;
  devResetToken?: string;
}

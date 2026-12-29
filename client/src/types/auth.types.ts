export type RoleName =
  | 'PATIENT'
  | 'RECEPTIONIST'
  | 'DOCTOR'
  | 'LAB_TECHNICIAN'
  | 'LAB_REVIEWER'
  | 'ADMIN';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';

export interface BranchAccess {
  branchId: string;
  branchCode: string;
  branchName: string;
  isPrimary: boolean;
}

export interface AuthUser {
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
  branches: BranchAccess[];
}

export interface AuthSessionPayload {
  user: AuthUser;
  accessToken: string;
}

export const ROLE_DEFAULT_ROUTES: Record<RoleName, string> = {
  PATIENT: '/patient/dashboard',
  RECEPTIONIST: '/receptionist/dashboard',
  DOCTOR: '/doctor/dashboard',
  LAB_TECHNICIAN: '/laboratory/technician',
  LAB_REVIEWER: '/laboratory/reviewer',
  ADMIN: '/admin/dashboard',
};

export const ROLE_LABELS: Record<RoleName, string> = {
  PATIENT: 'Patient Portal',
  RECEPTIONIST: 'Reception & Front Desk',
  DOCTOR: 'Physician Console',
  LAB_TECHNICIAN: 'Lab Technician',
  LAB_REVIEWER: 'Lab Reviewer',
  ADMIN: 'System Administrator',
};

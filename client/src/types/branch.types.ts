import type { RoleName } from './auth.types';

export interface BranchRecord {
  id: string;
  code: string;
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  country: string;
  phone: string;
  email: string | null;
  timezone: string;
  openingHours: Record<string, string> | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BranchUserAssignment {
  id: string;
  userId: string;
  branchId: string;
  isPrimary: boolean;
  grantedAt: string;
  revokedAt: string | null;
  grantedById: string | null;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive?: boolean;
    role: {
      name: RoleName;
    };
  };
  branch?: {
    id: string;
    code: string;
    name: string;
  };
}

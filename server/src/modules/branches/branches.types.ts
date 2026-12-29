export interface CreateBranchInput {
  code: string;
  name: string;
  addressLine1: string;
  addressLine2?: string | undefined;
  city: string;
  state?: string | undefined;
  postalCode?: string | undefined;
  country?: string | undefined;
  phone: string;
  email?: string | undefined;
  timezone?: string | undefined;
  openingHours?: Record<string, string> | undefined;
}

export interface UpdateBranchInput {
  name?: string | undefined;
  addressLine1?: string | undefined;
  addressLine2?: string | null | undefined;
  city?: string | undefined;
  state?: string | null | undefined;
  postalCode?: string | null | undefined;
  country?: string | undefined;
  phone?: string | undefined;
  email?: string | null | undefined;
  timezone?: string | undefined;
  openingHours?: Record<string, string> | null | undefined;
  isActive?: boolean | undefined;
}

export interface ListBranchesQuery {
  search?: string | undefined;
  city?: string | undefined;
  includeInactive?: boolean | undefined;
  page: number;
  limit: number;
}

export interface AssignUserBranchInput {
  userId: string;
  isPrimary?: boolean | undefined;
}

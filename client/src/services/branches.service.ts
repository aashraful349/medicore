import type { ApiSuccessResponse } from '@/types/api.types';
import type { BranchRecord, BranchUserAssignment } from '@/types/branch.types';
import { apiClient } from './api-client';

export type BranchItem = Pick<BranchRecord, 'id' | 'code' | 'name' | 'city' | 'timezone' | 'isActive'>;

export interface ListBranchesParams {
  search?: string;
  city?: string;
  includeInactive?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateBranchPayload {
  code: string;
  name: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode?: string;
  country?: string;
  phone: string;
  email?: string;
  timezone?: string;
  openingHours?: Record<string, string>;
}

export interface UpdateBranchPayload {
  name?: string;
  addressLine1?: string;
  addressLine2?: string | null;
  city?: string;
  state?: string | null;
  postalCode?: string | null;
  country?: string;
  phone?: string;
  email?: string | null;
  timezone?: string;
  openingHours?: Record<string, string> | null;
  isActive?: boolean;
}

export interface AssignUserBranchPayload {
  userId: string;
  isPrimary?: boolean;
}

export const branchesService = {
  async list(params?: { limit?: number }): Promise<BranchRecord[]> {
    const res = await apiClient.get<ApiSuccessResponse<BranchRecord[]>>('/branches', {
      params: { limit: params?.limit ?? 100 },
    });
    return res.data.data;
  },

  async listPaginated(params: ListBranchesParams) {
    const res = await apiClient.get<ApiSuccessResponse<BranchRecord[]>>('/branches', {
      params: {
        ...params,
        ...(params.includeInactive !== undefined
          ? { includeInactive: params.includeInactive ? 'true' : 'false' }
          : {}),
      },
    });
    return res.data;
  },

  async getById(branchId: string): Promise<BranchRecord> {
    const res = await apiClient.get<ApiSuccessResponse<BranchRecord>>(`/branches/${branchId}`);
    return res.data.data;
  },

  async create(payload: CreateBranchPayload): Promise<BranchRecord> {
    const res = await apiClient.post<ApiSuccessResponse<BranchRecord>>('/branches', payload);
    return res.data.data;
  },

  async update(branchId: string, payload: UpdateBranchPayload): Promise<BranchRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<BranchRecord>>(
      `/branches/${branchId}`,
      payload,
    );
    return res.data.data;
  },

  async listUsers(branchId: string): Promise<BranchUserAssignment[]> {
    const res = await apiClient.get<ApiSuccessResponse<BranchUserAssignment[]>>(
      `/branches/${branchId}/users`,
    );
    return res.data.data;
  },

  async assignUser(branchId: string, payload: AssignUserBranchPayload): Promise<BranchUserAssignment> {
    const res = await apiClient.post<ApiSuccessResponse<BranchUserAssignment>>(
      `/branches/${branchId}/users`,
      payload,
    );
    return res.data.data;
  },

  async revokeUser(branchId: string, userId: string): Promise<void> {
    await apiClient.delete(`/branches/${branchId}/users/${userId}`);
  },
};

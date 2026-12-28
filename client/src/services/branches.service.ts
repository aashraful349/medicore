import type { ApiSuccessResponse } from '@/types/api.types';
import { apiClient } from './api-client';

export interface BranchItem {
  id: string;
  code: string;
  name: string;
  city: string;
  timezone: string;
  isActive: boolean;
}

export const branchesService = {
  async list(params?: { limit?: number }) {
    const res = await apiClient.get<ApiSuccessResponse<BranchItem[]>>('/branches', {
      params: { limit: params?.limit ?? 100 },
    });
    return res.data.data;
  },
};

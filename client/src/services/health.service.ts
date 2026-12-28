import type { ApiSuccessResponse } from '@/types/api.types';
import { apiClient } from './api-client';

export interface HealthStatusData {
  status: 'ok' | 'degraded';
  service: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  checks: {
    database: 'connected' | 'disconnected' | 'skipped';
  };
}

export const healthService = {
  async check(): Promise<HealthStatusData> {
    const res = await apiClient.get<ApiSuccessResponse<HealthStatusData>>('/health');
    return res.data.data;
  },
};

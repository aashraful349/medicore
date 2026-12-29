import type {
  AnalyticsFilterParams,
  AnalyticsOverviewResponse,
  AppointmentPeriodStat,
  BranchAnalyticsStat,
  DiagnosticsAnalyticsResponse,
  DoctorAnalyticsStat,
  RevenueAnalyticsResponse,
} from '@/types/analytics.types';
import type { ApiSuccessResponse } from '@/types/api.types';
import { apiClient } from './api-client';

function cleanParams(params?: AnalyticsFilterParams) {
  if (!params) return undefined;
  return {
    ...(params.branchId ? { branchId: params.branchId } : {}),
    ...(params.fromDate ? { fromDate: params.fromDate } : {}),
    ...(params.toDate ? { toDate: params.toDate } : {}),
  };
}

export const analyticsService = {
  async getOverview(params?: AnalyticsFilterParams): Promise<AnalyticsOverviewResponse> {
    const res = await apiClient.get<ApiSuccessResponse<AnalyticsOverviewResponse>>(
      '/analytics/overview',
      { params: cleanParams(params) },
    );
    return res.data.data;
  },

  async getDailyAppointments(params?: AnalyticsFilterParams): Promise<AppointmentPeriodStat[]> {
    const res = await apiClient.get<ApiSuccessResponse<AppointmentPeriodStat[]>>(
      '/analytics/appointments/daily',
      { params: cleanParams(params) },
    );
    return res.data.data;
  },

  async getMonthlyAppointments(params?: AnalyticsFilterParams): Promise<AppointmentPeriodStat[]> {
    const res = await apiClient.get<ApiSuccessResponse<AppointmentPeriodStat[]>>(
      '/analytics/appointments/monthly',
      { params: cleanParams(params) },
    );
    return res.data.data;
  },

  async getRevenue(params?: AnalyticsFilterParams): Promise<RevenueAnalyticsResponse> {
    const res = await apiClient.get<ApiSuccessResponse<RevenueAnalyticsResponse>>(
      '/analytics/revenue',
      { params: cleanParams(params) },
    );
    return res.data.data;
  },

  async getDiagnostics(params?: AnalyticsFilterParams): Promise<DiagnosticsAnalyticsResponse> {
    const res = await apiClient.get<ApiSuccessResponse<DiagnosticsAnalyticsResponse>>(
      '/analytics/diagnostics',
      { params: cleanParams(params) },
    );
    return res.data.data;
  },

  async getDoctors(params?: AnalyticsFilterParams): Promise<DoctorAnalyticsStat[]> {
    const res = await apiClient.get<ApiSuccessResponse<DoctorAnalyticsStat[]>>(
      '/analytics/doctors',
      { params: cleanParams(params) },
    );
    return res.data.data;
  },

  async getBranches(params?: AnalyticsFilterParams): Promise<BranchAnalyticsStat[]> {
    const res = await apiClient.get<ApiSuccessResponse<BranchAnalyticsStat[]>>(
      '/analytics/branches',
      { params: cleanParams(params) },
    );
    return res.data.data;
  },
};

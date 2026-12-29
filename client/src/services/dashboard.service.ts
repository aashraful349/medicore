import type { ApiSuccessResponse } from '@/types/api.types';
import { apiClient } from './api-client';

export interface AppointmentItem {
  id: string;
  appointmentNumber: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  status: string;
  type: string;
  branch?: { id: string; code: string; name: string };
  patient?: { id: string; patientCode: string; firstName: string; lastName: string };
  doctor?: { id: string; qualification: string; user: { firstName: string; lastName: string } };
}

export interface DiagnosticOrderItem {
  id: string;
  orderNumber: string;
  priority: string;
  status: string;
  orderedAt: string;
  patient?: { patientCode: string; firstName: string; lastName: string };
  items?: Array<{ id: string; status: string }>;
}

export interface DiagnosticReportItem {
  id: string;
  reportNumber: string;
  status: string;
  version: number;
  publishedAt: string | null;
  testOrder?: {
    orderNumber: string;
    patient?: { patientCode: string; firstName: string; lastName: string };
  };
}

export interface InvoiceSummaryItem {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  totalAmount: string;
  paidAmount: string;
  balanceDue: string;
}

export interface QueueSnapshotData {
  branchId: string;
  branchCode: string;
  branchName: string;
  queueDate: string;
  averageServiceMinutes: number;
  summary: {
    total: number;
    waiting: number;
    called: number;
    inService: number;
    completed: number;
    skipped: number;
    cancelled: number;
  };
  entries: Array<{
    id: string;
    tokenCode: string;
    serialNumber: number;
    priority: string;
    status: string;
    roomNumber: string | null;
    queuePosition: number | null;
    estimatedWaitMinutes: number;
    patient?: { firstName: string; lastName: string; patientCode: string };
  }>;
}

export interface AnalyticsOverviewData {
  totalPatients: number;
  totalAppointments: number;
  totalTestOrders: number;
  financials: {
    invoiceCount: number;
    totalBilled: string;
    totalPaid: string;
    outstandingBalance: string;
  };
}

export interface DailyAppointmentPoint {
  period: string;
  total: number;
  completed: number;
  cancelled: number;
  noShow: number;
}

export const dashboardService = {
  async getAppointments(params?: { branchId?: string | null; limit?: number }) {
    const res = await apiClient.get<ApiSuccessResponse<AppointmentItem[]>>('/appointments', {
      params: {
        ...(params?.branchId ? { branchId: params.branchId } : {}),
        limit: params?.limit ?? 10,
      },
    });
    return res.data;
  },

  async getDiagnosticOrders(params?: { branchId?: string | null; limit?: number }) {
    const res = await apiClient.get<ApiSuccessResponse<DiagnosticOrderItem[]>>(
      '/diagnostics/orders',
      {
        params: {
          ...(params?.branchId ? { branchId: params.branchId } : {}),
          limit: params?.limit ?? 10,
        },
      },
    );
    return res.data;
  },

  async getDiagnosticReports(params?: { branchId?: string | null; status?: string; limit?: number }) {
    const res = await apiClient.get<ApiSuccessResponse<DiagnosticReportItem[]>>(
      '/diagnostics/reports',
      {
        params: {
          ...(params?.branchId ? { branchId: params.branchId } : {}),
          ...(params?.status ? { status: params.status } : {}),
          limit: params?.limit ?? 10,
        },
      },
    );
    return res.data;
  },

  async getInvoices(params?: { branchId?: string | null; limit?: number }) {
    const res = await apiClient.get<ApiSuccessResponse<InvoiceSummaryItem[]>>(
      '/billing/invoices',
      {
        params: {
          ...(params?.branchId ? { branchId: params.branchId } : {}),
          limit: params?.limit ?? 10,
        },
      },
    );
    return res.data;
  },

  async getQueueSnapshot(branchId: string, doctorId?: string | null) {
    const res = await apiClient.get<ApiSuccessResponse<QueueSnapshotData>>('/queues/snapshot', {
      params: {
        branchId,
        ...(doctorId ? { doctorId } : {}),
      },
    });
    return res.data.data;
  },

  async getAnalyticsOverview(branchId?: string | null) {
    const res = await apiClient.get<ApiSuccessResponse<AnalyticsOverviewData>>(
      '/analytics/overview',
      {
        params: branchId ? { branchId } : undefined,
      },
    );
    return res.data.data;
  },

  async getDailyAppointments(branchId?: string | null) {
    const res = await apiClient.get<ApiSuccessResponse<DailyAppointmentPoint[]>>(
      '/analytics/appointments/daily',
      {
        params: branchId ? { branchId } : undefined,
      },
    );
    return res.data.data;
  },
};

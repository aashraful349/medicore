import type { ApiSuccessResponse } from '@/types/api.types';
import type {
  AbnormalFlag,
  DiagnosticReportRecord,
  DiagnosticReportStatus,
  DiagnosticTestRecord,
  OrderPriority,
  SampleStatus,
  SampleType,
  TestCategory,
  TestOrderItemRecord,
  TestOrderRecord,
  TestOrderStatus,
  TestSampleRecord,
} from '@/types/diagnostic.types';
import { apiClient } from './api-client';

export const diagnosticsService = {
  async listTests(params?: {
    search?: string;
    category?: TestCategory;
    sampleType?: SampleType;
    includeInactive?: boolean;
    page?: number;
    limit?: number;
  }) {
    const res = await apiClient.get<ApiSuccessResponse<DiagnosticTestRecord[]>>(
      '/diagnostics/tests',
      { params },
    );
    return res.data;
  },

  async createOrder(payload: {
    patientId: string;
    branchId: string;
    doctorId?: string;
    priority?: OrderPriority;
    clinicalIndication?: string;
    notes?: string;
    diagnosticTestIds: string[];
  }): Promise<TestOrderRecord> {
    const res = await apiClient.post<ApiSuccessResponse<TestOrderRecord>>(
      '/diagnostics/orders',
      payload,
    );
    return res.data.data;
  },

  async listOrders(params?: {
    patientId?: string;
    branchId?: string;
    doctorId?: string;
    status?: TestOrderStatus;
    priority?: OrderPriority;
    page?: number;
    limit?: number;
  }) {
    const res = await apiClient.get<ApiSuccessResponse<TestOrderRecord[]>>('/diagnostics/orders', {
      params,
    });
    return res.data;
  },

  async getOrderById(orderId: string): Promise<TestOrderRecord> {
    const res = await apiClient.get<ApiSuccessResponse<TestOrderRecord>>(
      `/diagnostics/orders/${orderId}`,
    );
    return res.data.data;
  },

  async collectSample(
    orderId: string,
    payload: {
      testOrderItemId?: string;
      sampleType: SampleType;
      storageLocation?: string;
      notes?: string;
    },
  ): Promise<TestSampleRecord> {
    const res = await apiClient.post<ApiSuccessResponse<TestSampleRecord>>(
      `/diagnostics/orders/${orderId}/samples`,
      payload,
    );
    return res.data.data;
  },

  async updateSampleStatus(
    sampleId: string,
    payload: {
      status: SampleStatus | 'PROCESSING';
      rejectionReason?: string;
      storageLocation?: string;
      notes?: string;
    },
  ): Promise<TestSampleRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<TestSampleRecord>>(
      `/diagnostics/samples/${sampleId}/status`,
      payload,
    );
    return res.data.data;
  },

  async enterItemResult(
    orderId: string,
    itemId: string,
    payload: {
      resultValue: string;
      resultUnit?: string;
      referenceRange?: string;
      abnormalFlag?: AbnormalFlag;
      technicianNotes?: string;
    },
  ): Promise<TestOrderItemRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<TestOrderItemRecord>>(
      `/diagnostics/orders/${orderId}/items/${itemId}/result`,
      payload,
    );
    return res.data.data;
  },

  async listReports(params?: {
    patientId?: string;
    branchId?: string;
    status?: DiagnosticReportStatus;
    publishedOnly?: boolean;
    page?: number;
    limit?: number;
  }) {
    const res = await apiClient.get<ApiSuccessResponse<DiagnosticReportRecord[]>>(
      '/diagnostics/reports',
      {
        params: {
          ...params,
          ...(params?.publishedOnly !== undefined
            ? { publishedOnly: params.publishedOnly ? 'true' : 'false' }
            : {}),
        },
      },
    );
    return res.data;
  },

  async getReportById(reportId: string): Promise<DiagnosticReportRecord> {
    const res = await apiClient.get<ApiSuccessResponse<DiagnosticReportRecord>>(
      `/diagnostics/reports/${reportId}`,
    );
    return res.data.data;
  },

  async createReport(payload: {
    testOrderId: string;
    summary?: string;
    findings?: string;
    interpretation?: string;
  }): Promise<DiagnosticReportRecord> {
    const res = await apiClient.post<ApiSuccessResponse<DiagnosticReportRecord>>(
      '/diagnostics/reports',
      payload,
    );
    return res.data.data;
  },

  async updateReport(
    reportId: string,
    payload: { summary?: string; findings?: string; interpretation?: string },
  ): Promise<DiagnosticReportRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<DiagnosticReportRecord>>(
      `/diagnostics/reports/${reportId}`,
      payload,
    );
    return res.data.data;
  },

  async uploadReportAttachment(reportId: string, file: File): Promise<DiagnosticReportRecord> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post<ApiSuccessResponse<DiagnosticReportRecord>>(
      `/diagnostics/reports/${reportId}/attachment`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.data;
  },

  async downloadReportAttachment(reportId: string): Promise<Blob> {
    const res = await apiClient.get<Blob>(`/diagnostics/reports/${reportId}/attachment`, {
      responseType: 'blob',
    });
    return res.data;
  },

  async submitReport(reportId: string): Promise<DiagnosticReportRecord> {
    const res = await apiClient.post<ApiSuccessResponse<DiagnosticReportRecord>>(
      `/diagnostics/reports/${reportId}/submit`,
    );
    return res.data.data;
  },

  async reviewReport(
    reportId: string,
    payload: { decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED'; reviewComments: string },
  ): Promise<DiagnosticReportRecord> {
    const res = await apiClient.post<ApiSuccessResponse<DiagnosticReportRecord>>(
      `/diagnostics/reports/${reportId}/review`,
      payload,
    );
    return res.data.data;
  },

  async publishReport(reportId: string): Promise<DiagnosticReportRecord> {
    const res = await apiClient.post<ApiSuccessResponse<DiagnosticReportRecord>>(
      `/diagnostics/reports/${reportId}/publish`,
    );
    return res.data.data;
  },
};

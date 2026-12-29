import type { ApiSuccessResponse } from '@/types/api.types';
import type {
  InvoiceItemType,
  InvoiceRecord,
  InvoiceStatus,
  PaymentMethod,
  PaymentReceiptDto,
  PaymentRecord,
  PaymentStatus,
  RefundRecord,
  RefundStatus,
} from '@/types/billing.types';
import { apiClient } from './api-client';

export interface CreateInvoiceItemPayload {
  itemType: InvoiceItemType;
  diagnosticTestId?: string;
  description: string;
  quantity: number;
  unitPrice: string;
  discountAmount?: string;
  taxAmount?: string;
}

export interface CreateInvoicePayload {
  patientId: string;
  branchId: string;
  appointmentId?: string;
  testOrderId?: string;
  currency?: string;
  discountAmount?: string;
  taxAmount?: string;
  dueDate?: string;
  notes?: string;
  issueImmediately?: boolean;
  items: CreateInvoiceItemPayload[];
}

export interface RecordPaymentPayload {
  amount: string;
  method: PaymentMethod;
  idempotencyKey?: string;
  transactionReference?: string;
  notes?: string;
  simulateFailure?: boolean;
}

export const billingService = {
  async listInvoices(params?: {
    patientId?: string;
    branchId?: string;
    status?: InvoiceStatus;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const res = await apiClient.get<ApiSuccessResponse<InvoiceRecord[]>>('/billing/invoices', {
      params,
    });
    return res.data;
  },

  async getInvoiceById(invoiceId: string): Promise<InvoiceRecord> {
    const res = await apiClient.get<ApiSuccessResponse<InvoiceRecord>>(
      `/billing/invoices/${invoiceId}`,
    );
    return res.data.data;
  },

  async createInvoice(payload: CreateInvoicePayload): Promise<InvoiceRecord> {
    const res = await apiClient.post<ApiSuccessResponse<InvoiceRecord>>(
      '/billing/invoices',
      payload,
    );
    return res.data.data;
  },

  async addInvoiceItem(
    invoiceId: string,
    payload: CreateInvoiceItemPayload,
  ): Promise<InvoiceRecord> {
    const res = await apiClient.post<ApiSuccessResponse<InvoiceRecord>>(
      `/billing/invoices/${invoiceId}/items`,
      payload,
    );
    return res.data.data;
  },

  async updateInvoiceStatus(
    invoiceId: string,
    payload: { status: 'ISSUED' | 'VOID'; voidReason?: string },
  ): Promise<InvoiceRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<InvoiceRecord>>(
      `/billing/invoices/${invoiceId}/status`,
      payload,
    );
    return res.data.data;
  },

  async recordPayment(invoiceId: string, payload: RecordPaymentPayload): Promise<PaymentRecord> {
    const res = await apiClient.post<ApiSuccessResponse<PaymentRecord>>(
      `/billing/invoices/${invoiceId}/payments`,
      payload,
    );
    return res.data.data;
  },

  async listPayments(params?: {
    invoiceId?: string;
    branchId?: string;
    method?: PaymentMethod;
    status?: PaymentStatus;
    page?: number;
    limit?: number;
  }) {
    const res = await apiClient.get<ApiSuccessResponse<PaymentRecord[]>>('/billing/payments', {
      params,
    });
    return res.data;
  },

  async getReceipt(paymentId: string): Promise<PaymentReceiptDto> {
    const res = await apiClient.get<ApiSuccessResponse<PaymentReceiptDto>>(
      `/billing/payments/${paymentId}/receipt`,
    );
    return res.data.data;
  },

  async requestRefund(
    invoiceId: string,
    payload: { paymentId: string; amount: string; reason: string },
  ): Promise<RefundRecord> {
    const res = await apiClient.post<ApiSuccessResponse<RefundRecord>>(
      `/billing/invoices/${invoiceId}/refunds`,
      payload,
    );
    return res.data.data;
  },

  async listRefunds(params?: {
    invoiceId?: string;
    branchId?: string;
    status?: RefundStatus;
    page?: number;
    limit?: number;
  }) {
    const res = await apiClient.get<ApiSuccessResponse<RefundRecord[]>>('/billing/refunds', {
      params,
    });
    return res.data;
  },

  async reviewRefund(
    refundId: string,
    payload: { decision: 'APPROVED' | 'REJECTED'; rejectedReason?: string },
  ): Promise<RefundRecord> {
    const res = await apiClient.post<ApiSuccessResponse<RefundRecord>>(
      `/billing/refunds/${refundId}/review`,
      payload,
    );
    return res.data.data;
  },
};

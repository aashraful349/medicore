import type {
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from '@prisma/client';

export interface CreateInvoiceItemInput {
  itemType: InvoiceItemType;
  diagnosticTestId?: string | undefined;
  description: string;
  quantity: number;
  unitPrice: string;
  discountAmount?: string | undefined;
  taxAmount?: string | undefined;
}

export interface CreateInvoiceInput {
  patientId: string;
  branchId: string;
  appointmentId?: string | undefined;
  testOrderId?: string | undefined;
  currency?: string | undefined;
  discountAmount?: string | undefined;
  taxAmount?: string | undefined;
  dueDate?: Date | undefined;
  notes?: string | undefined;
  issueImmediately?: boolean | undefined;
  items: CreateInvoiceItemInput[];
}

export interface AddInvoiceItemInput extends CreateInvoiceItemInput {}

export interface UpdateInvoiceStatusInput {
  status: 'ISSUED' | 'VOID';
  voidReason?: string | undefined;
}

export interface ListInvoicesQuery {
  patientId?: string | undefined;
  branchId?: string | undefined;
  status?: InvoiceStatus | undefined;
  search?: string | undefined;
  page: number;
  limit: number;
}

export interface RecordPaymentInput {
  amount: string;
  method: PaymentMethod;
  idempotencyKey?: string | undefined;
  transactionReference?: string | undefined;
  notes?: string | undefined;
  simulateFailure?: boolean | undefined;
}

export interface ListPaymentsQuery {
  invoiceId?: string | undefined;
  branchId?: string | undefined;
  method?: PaymentMethod | undefined;
  status?: PaymentStatus | undefined;
  page: number;
  limit: number;
}

export interface RequestRefundInput {
  paymentId: string;
  amount: string;
  reason: string;
}

export interface ReviewRefundInput {
  decision: 'APPROVED' | 'REJECTED';
  rejectedReason?: string | undefined;
}

export interface ListRefundsQuery {
  invoiceId?: string | undefined;
  branchId?: string | undefined;
  status?: RefundStatus | undefined;
  page: number;
  limit: number;
}

export interface BillingActorContext {
  userId: string;
  role: string;
}

export interface PaymentReceiptDto {
  receiptNumber: string;
  paymentId: string;
  paymentNumber: string;
  transactionReference: string | null;
  paidAt: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountPaid: string;
  currency: string;
  invoice: {
    id: string;
    invoiceNumber: string;
    status: InvoiceStatus;
    totalAmount: string;
    totalPaidToDate: string;
    refundedAmount: string;
    outstandingBalance: string;
  };
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
  };
  branch: {
    id: string;
    code: string;
    name: string;
  };
}

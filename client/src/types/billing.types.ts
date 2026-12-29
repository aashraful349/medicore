export type InvoiceStatus =
  | 'DRAFT'
  | 'ISSUED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'VOID'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type InvoiceItemType =
  | 'CONSULTATION'
  | 'DIAGNOSTIC_TEST'
  | 'PROCEDURE'
  | 'MEDICATION'
  | 'SERVICE_FEE'
  | 'OTHER';

export type PaymentMethod =
  | 'CASH'
  | 'CARD'
  | 'BANK_TRANSFER'
  | 'MOBILE_MONEY'
  | 'INSURANCE'
  | 'ONLINE';

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REVERSED';

export type RefundStatus = 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED';

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: 'Draft',
  ISSUED: 'Issued',
  PARTIALLY_PAID: 'Partially Paid',
  PAID: 'Paid',
  VOID: 'Void',
  PARTIALLY_REFUNDED: 'Partially Refunded',
  REFUNDED: 'Refunded',
};

export const INVOICE_ITEM_TYPE_LABELS: Record<InvoiceItemType, string> = {
  CONSULTATION: 'Consultation',
  DIAGNOSTIC_TEST: 'Diagnostic Test',
  PROCEDURE: 'Procedure',
  MEDICATION: 'Medication',
  SERVICE_FEE: 'Service Fee',
  OTHER: 'Other',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_MONEY: 'Mobile Banking',
  INSURANCE: 'Insurance',
  ONLINE: 'Online Gateway',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'Pending',
  SUCCEEDED: 'Succeeded',
  FAILED: 'Failed',
  REVERSED: 'Reversed',
};

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  REQUESTED: 'Requested',
  APPROVED: 'Approved',
  PROCESSED: 'Processed',
  REJECTED: 'Rejected',
};

export interface InvoiceItemRecord {
  id: string;
  invoiceId: string;
  itemType: InvoiceItemType;
  diagnosticTestId: string | null;
  description: string;
  quantity: number;
  unitPrice: string;
  discountAmount: string;
  taxAmount: string;
  lineTotal: string;
  createdAt: string;
  diagnosticTest?: {
    id: string;
    code: string;
    name: string;
  } | null;
}

export interface PaymentSummaryRecord {
  id: string;
  invoiceId: string;
  branchId: string;
  paymentNumber: string;
  amount: string;
  currency?: string;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionReference: string | null;
  idempotencyKey?: string | null;
  notes: string | null;
  paidAt: string;
  createdAt: string;
}

export interface RefundSummaryRecord {
  id: string;
  invoiceId: string;
  paymentId: string;
  branchId: string;
  refundNumber: string;
  amount: string;
  currency?: string;
  reason: string;
  status: RefundStatus;
  rejectedReason: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  patientId: string;
  branchId: string;
  appointmentId: string | null;
  testOrderId: string | null;
  status: InvoiceStatus;
  currency: string;
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  totalAmount: string;
  paidAmount: string;
  refundedAmount: string;
  balanceDue: string;
  dueDate: string | null;
  notes: string | null;
  issuedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  createdAt: string;
  updatedAt: string;
  patient: {
    id: string;
    userId: string | null;
    patientCode: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string | null;
  };
  branch: {
    id: string;
    code: string;
    name: string;
    city: string;
  };
  items: InvoiceItemRecord[];
  payments: PaymentSummaryRecord[];
  refunds: RefundSummaryRecord[];
}

export interface PaymentRecord extends PaymentSummaryRecord {
  invoice: {
    id: string;
    invoiceNumber: string;
    status: InvoiceStatus;
    currency: string;
    totalAmount: string;
    paidAmount: string;
    refundedAmount: string;
    balanceDue: string;
    patient: {
      id: string;
      userId: string | null;
      patientCode: string;
      firstName: string;
      lastName: string;
    };
  };
  branch: {
    id: string;
    code: string;
    name: string;
  };
  receivedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
}

export interface RefundRecord extends RefundSummaryRecord {
  invoice: {
    id: string;
    invoiceNumber: string;
    status: InvoiceStatus;
    currency: string;
    totalAmount: string;
    paidAmount: string;
    refundedAmount: string;
    balanceDue: string;
    patient: {
      id: string;
      userId: string | null;
      patientCode: string;
      firstName: string;
      lastName: string;
    };
  };
  payment: {
    id: string;
    paymentNumber: string;
    amount: string;
    method: PaymentMethod;
  };
  branch: {
    id: string;
    code: string;
    name: string;
  };
  requestedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  approvedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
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

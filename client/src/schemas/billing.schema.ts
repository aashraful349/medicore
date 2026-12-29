import { z } from 'zod';

const moneyString = z
  .string()
  .trim()
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), 'Enter a valid amount (max 2 decimal places)');

const positiveMoneyString = moneyString.refine(
  (v) => Number(v) > 0,
  'Amount must be greater than zero',
);

export const invoiceItemFormSchema = z.object({
  itemType: z.enum([
    'CONSULTATION',
    'DIAGNOSTIC_TEST',
    'PROCEDURE',
    'MEDICATION',
    'SERVICE_FEE',
    'OTHER',
  ]),
  description: z.string().trim().min(2, 'Description is required').max(255),
  quantity: z.coerce.number().int().min(1, 'Min quantity is 1').max(1000),
  unitPrice: moneyString,
  discountAmount: moneyString,
  taxAmount: moneyString,
});

export type InvoiceItemFormValues = z.infer<typeof invoiceItemFormSchema>;

export const createInvoiceFormSchema = z.object({
  patientId: z.string().uuid('Select a patient'),
  branchId: z.string().uuid('Select a branch'),
  currency: z.string().trim().toUpperCase().length(3, 'Use 3-letter currency code'),
  discountAmount: moneyString,
  taxAmount: moneyString,
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
  issueImmediately: z.boolean(),
  items: z.array(invoiceItemFormSchema).min(1, 'Add at least one invoice item').max(100),
});

export type CreateInvoiceFormValues = z.infer<typeof createInvoiceFormSchema>;

export const voidInvoiceFormSchema = z.object({
  voidReason: z.string().trim().min(3, 'Provide a reason for voiding (min 3 characters)').max(1000),
});

export type VoidInvoiceFormValues = z.infer<typeof voidInvoiceFormSchema>;

export const recordPaymentFormSchema = z.object({
  amount: positiveMoneyString,
  method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_MONEY', 'INSURANCE', 'ONLINE']),
  idempotencyKey: z.string().trim().min(4).max(120).optional().or(z.literal('')),
  transactionReference: z.string().trim().min(3).max(128).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  simulateFailure: z.boolean().optional(),
});

export type RecordPaymentFormValues = z.infer<typeof recordPaymentFormSchema>;

export const requestRefundFormSchema = z.object({
  paymentId: z.string().uuid('Select a payment'),
  amount: positiveMoneyString,
  reason: z.string().trim().min(3, 'Refund reason is required (min 3 characters)').max(1000),
});

export type RequestRefundFormValues = z.infer<typeof requestRefundFormSchema>;

export const reviewRefundFormSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    rejectedReason: z.string().trim().max(1000).optional().or(z.literal('')),
  })
  .refine(
    (d) =>
      d.decision !== 'REJECTED' ||
      (typeof d.rejectedReason === 'string' && d.rejectedReason.trim().length >= 3),
    {
      message: 'Rejection reason is required when rejecting a refund',
      path: ['rejectedReason'],
    },
  );

export type ReviewRefundFormValues = z.infer<typeof reviewRefundFormSchema>;

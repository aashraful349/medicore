import {
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from '@prisma/client';
import { z } from 'zod';

const moneyStringSchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), 'Must be a valid non-negative monetary amount (max 2 decimals)');

const positiveMoneyStringSchema = moneyStringSchema.refine(
  (v) => Number(v) > 0,
  'Monetary amount must be greater than zero',
);

/**
 * Accepts `MOBILE_BANKING` as an alias for Prisma `PaymentMethod.MOBILE_MONEY`.
 */
const paymentMethodInputSchema = z.preprocess(
  (val) => (val === 'MOBILE_BANKING' ? PaymentMethod.MOBILE_MONEY : val),
  z.nativeEnum(PaymentMethod),
);

export const invoiceIdParamSchema = z.object({
  invoiceId: z.string().uuid('Invalid invoice ID'),
});

export const paymentIdParamSchema = z.object({
  paymentId: z.string().uuid('Invalid payment ID'),
});

export const refundIdParamSchema = z.object({
  refundId: z.string().uuid('Invalid refund ID'),
});

export const invoiceItemSchema = z.object({
  itemType: z.nativeEnum(InvoiceItemType),
  diagnosticTestId: z.string().uuid('Invalid diagnostic test ID').optional(),
  description: z.string().trim().min(2).max(255),
  quantity: z.coerce.number().int().min(1).max(1000).default(1),
  unitPrice: moneyStringSchema,
  discountAmount: moneyStringSchema.default('0.00'),
  taxAmount: moneyStringSchema.default('0.00'),
});

export const createInvoiceSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
  branchId: z.string().uuid('Invalid branch ID'),
  appointmentId: z.string().uuid('Invalid appointment ID').optional(),
  testOrderId: z.string().uuid('Invalid test order ID').optional(),
  currency: z.string().trim().toUpperCase().length(3).default('USD'),
  discountAmount: moneyStringSchema.default('0.00'),
  taxAmount: moneyStringSchema.default('0.00'),
  dueDate: z.coerce.date().optional(),
  notes: z.string().trim().max(2000).optional(),
  issueImmediately: z.boolean().default(true),
  items: z.array(invoiceItemSchema).min(1, 'Invoice must include at least one item').max(100),
});

export const updateInvoiceStatusSchema = z
  .object({
    status: z.enum(['ISSUED', 'VOID']),
    voidReason: z.string().trim().max(1000).optional(),
  })
  .refine(
    (d) => d.status !== 'VOID' || (typeof d.voidReason === 'string' && d.voidReason.trim().length >= 3),
    {
      message: 'voidReason is required when voiding an invoice',
      path: ['voidReason'],
    },
  );

export const listInvoicesQuerySchema = z.object({
  patientId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  status: z.nativeEnum(InvoiceStatus).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const recordPaymentSchema = z.object({
  amount: positiveMoneyStringSchema,
  method: paymentMethodInputSchema,
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  transactionReference: z.string().trim().min(3).max(128).optional(),
  notes: z.string().trim().max(1000).optional(),
  simulateFailure: z.boolean().optional(),
});

export const listPaymentsQuerySchema = z.object({
  invoiceId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  method: paymentMethodInputSchema.optional(),
  status: z.nativeEnum(PaymentStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const requestRefundSchema = z.object({
  paymentId: z.string().uuid('Invalid payment ID'),
  amount: positiveMoneyStringSchema,
  reason: z.string().trim().min(3, 'Refund reason is required').max(1000),
});

export const reviewRefundSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    rejectedReason: z.string().trim().max(1000).optional(),
  })
  .refine(
    (d) =>
      d.decision !== 'REJECTED' ||
      (typeof d.rejectedReason === 'string' && d.rejectedReason.trim().length >= 3),
    {
      message: 'rejectedReason is required when rejecting a refund',
      path: ['rejectedReason'],
    },
  );

export const listRefundsQuerySchema = z.object({
  invoiceId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  status: z.nativeEnum(RefundStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

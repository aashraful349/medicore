import {
  AbnormalFlag,
  DiagnosticReportStatus,
  OrderPriority,
  SampleStatus,
  SampleType,
  TestCategory,
  TestOrderStatus,
} from '@prisma/client';
import { z } from 'zod';

const decimalStringSchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), 'Must be a valid non-negative monetary amount');

/**
 * Accepts `PROCESSING` as a friendly alias for Prisma `SampleStatus.IN_TESTING`.
 */
const sampleStatusInputSchema = z.preprocess(
  (val) => (val === 'PROCESSING' ? SampleStatus.IN_TESTING : val),
  z.nativeEnum(SampleStatus),
);

export const testIdParamSchema = z.object({
  testId: z.string().uuid('Invalid diagnostic test ID'),
});

export const orderIdParamSchema = z.object({
  orderId: z.string().uuid('Invalid test order ID'),
});

export const orderItemParamsSchema = z.object({
  orderId: z.string().uuid('Invalid test order ID'),
  itemId: z.string().uuid('Invalid test order item ID'),
});

export const sampleIdParamSchema = z.object({
  sampleId: z.string().uuid('Invalid sample ID'),
});

export const reportIdParamSchema = z.object({
  reportId: z.string().uuid('Invalid diagnostic report ID'),
});

export const patientIdParamSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
});

export const createDiagnosticTestSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, 'Code may only contain uppercase letters, digits, underscores, and hyphens'),
  name: z.string().trim().min(2).max(150),
  category: z.nativeEnum(TestCategory),
  description: z.string().trim().max(2000).optional(),
  sampleType: z.nativeEnum(SampleType),
  unitPrice: decimalStringSchema,
  turnaroundHours: z.coerce.number().int().min(1).max(720).default(24),
  referenceRangeText: z.string().trim().max(2000).optional(),
  requiresFasting: z.boolean().default(false),
});

export const updateDiagnosticTestSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    category: z.nativeEnum(TestCategory).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    sampleType: z.nativeEnum(SampleType).optional(),
    unitPrice: decimalStringSchema.optional(),
    turnaroundHours: z.coerce.number().int().min(1).max(720).optional(),
    referenceRangeText: z.string().trim().max(2000).nullable().optional(),
    requiresFasting: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listDiagnosticTestsQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.nativeEnum(TestCategory).optional(),
  sampleType: z.nativeEnum(SampleType).optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createTestOrderSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
  branchId: z.string().uuid('Invalid branch ID'),
  doctorId: z.string().uuid('Invalid doctor ID').optional(),
  consultationId: z.string().uuid('Invalid consultation ID').optional(),
  priority: z.nativeEnum(OrderPriority).default(OrderPriority.ROUTINE),
  clinicalIndication: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(2000).optional(),
  diagnosticTestIds: z
    .array(z.string().uuid('Invalid diagnostic test ID'))
    .min(1, 'At least one diagnostic test is required')
    .max(30),
});

export const listTestOrdersQuerySchema = z.object({
  patientId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  doctorId: z.string().uuid().optional(),
  status: z.nativeEnum(TestOrderStatus).optional(),
  priority: z.nativeEnum(OrderPriority).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const collectSampleSchema = z.object({
  testOrderItemId: z.string().uuid('Invalid order item ID').optional(),
  sampleType: z.nativeEnum(SampleType),
  storageLocation: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateSampleStatusSchema = z
  .object({
    status: sampleStatusInputSchema,
    rejectionReason: z.string().trim().max(1000).optional(),
    storageLocation: z.string().trim().max(100).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine(
    (d) =>
      d.status !== SampleStatus.REJECTED ||
      (typeof d.rejectionReason === 'string' && d.rejectionReason.trim().length >= 3),
    {
      message: 'rejectionReason is required when rejecting a sample',
      path: ['rejectionReason'],
    },
  );

export const assignTechnicianSchema = z.object({
  technicianUserId: z.string().uuid('Invalid technician user ID'),
});

export const enterTestResultSchema = z.object({
  resultValue: z.string().trim().min(1, 'Result value is required').max(4000),
  resultUnit: z.string().trim().max(64).optional(),
  referenceRange: z.string().trim().max(255).optional(),
  abnormalFlag: z.nativeEnum(AbnormalFlag).optional(),
  technicianNotes: z.string().trim().max(2000).optional(),
});

export const createReportSchema = z.object({
  testOrderId: z.string().uuid('Invalid test order ID'),
  summary: z.string().trim().max(4000).optional(),
  findings: z.string().trim().max(8000).optional(),
  interpretation: z.string().trim().max(4000).optional(),
});

export const updateReportSchema = z
  .object({
    summary: z.string().trim().max(4000).optional(),
    findings: z.string().trim().max(8000).optional(),
    interpretation: z.string().trim().max(4000).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const reviewReportSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'REVISION_REQUESTED']),
  reviewComments: z.string().trim().min(3, 'Review comments are required').max(2000),
});

export const listReportsQuerySchema = z.object({
  patientId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  status: z.nativeEnum(DiagnosticReportStatus).optional(),
  publishedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

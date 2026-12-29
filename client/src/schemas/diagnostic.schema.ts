import { z } from 'zod';

export const createTestOrderSchema = z.object({
  patientId: z.string().uuid('Select a patient'),
  branchId: z.string().uuid('Select a branch'),
  priority: z.enum(['ROUTINE', 'URGENT', 'STAT']),
  clinicalIndication: z.string().trim().max(2000).optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
  diagnosticTestIds: z.array(z.string().uuid()).min(1, 'Select at least one diagnostic test'),
});

export type CreateTestOrderFormValues = z.infer<typeof createTestOrderSchema>;

export const collectSampleSchema = z.object({
  testOrderItemId: z.string().uuid().optional().or(z.literal('')),
  sampleType: z.enum(['BLOOD', 'URINE', 'STOOL', 'SALIVA', 'SWAB', 'TISSUE', 'IMAGING', 'NONE']),
  storageLocation: z.string().trim().max(100).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type CollectSampleFormValues = z.infer<typeof collectSampleSchema>;

export const enterTestResultSchema = z.object({
  resultValue: z.string().trim().min(1, 'Result value is required').max(4000),
  resultUnit: z.string().trim().max(64).optional().or(z.literal('')),
  referenceRange: z.string().trim().max(255).optional().or(z.literal('')),
  abnormalFlag: z.enum(['NORMAL', 'LOW', 'HIGH', 'CRITICAL', 'ABNORMAL']).optional().or(z.literal('')),
  technicianNotes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export type EnterTestResultFormValues = z.infer<typeof enterTestResultSchema>;

export const reportFormSchema = z.object({
  summary: z.string().trim().max(4000).optional().or(z.literal('')),
  findings: z.string().trim().max(8000).optional().or(z.literal('')),
  interpretation: z.string().trim().max(4000).optional().or(z.literal('')),
});

export type ReportFormValues = z.infer<typeof reportFormSchema>;

export const reviewReportSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'REVISION_REQUESTED']),
  reviewComments: z.string().trim().min(3, 'Review comments are required (min 3 characters)').max(2000),
});

export type ReviewReportFormValues = z.infer<typeof reviewReportSchema>;

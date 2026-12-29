import { z } from 'zod';

export const analyticsFilterSchema = z
  .object({
    branchId: z.string().uuid('Invalid branch').optional().or(z.literal('')),
    fromDate: z.string().optional().or(z.literal('')),
    toDate: z.string().optional().or(z.literal('')),
  })
  .refine((d) => !d.fromDate || !d.toDate || d.fromDate <= d.toDate, {
    message: 'Start date must be on or before end date',
    path: ['toDate'],
  });

export type AnalyticsFilterFormValues = z.infer<typeof analyticsFilterSchema>;

import { z } from 'zod';

export const analyticsFilterQuerySchema = z
  .object({
    branchId: z.string().uuid('Invalid branch ID').optional(),
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
  })
  .refine(
    (d) => !d.fromDate || !d.toDate || d.fromDate <= d.toDate,
    {
      message: 'fromDate must be earlier than or equal to toDate',
      path: ['toDate'],
    },
  );

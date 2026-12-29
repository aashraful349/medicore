import { z } from 'zod';

export const healthQuerySchema = z.object({
  checkDb: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
});

export type HealthQueryInput = z.infer<typeof healthQuerySchema>;

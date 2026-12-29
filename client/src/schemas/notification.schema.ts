import { z } from 'zod';

export const triggerRemindersSchema = z.object({
  branchId: z.string().uuid('Select a valid branch').optional().or(z.literal('')),
  hoursAhead: z.coerce
    .number()
    .int('Must be a whole number of hours')
    .min(1, 'Minimum is 1 hour')
    .max(168, 'Maximum is 168 hours (7 days)'),
});

export type TriggerRemindersFormValues = z.infer<typeof triggerRemindersSchema>;

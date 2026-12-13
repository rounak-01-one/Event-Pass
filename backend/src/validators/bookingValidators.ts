import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: 'tickets must be a whole number' })
    .int('tickets must be a whole number')
    .min(1, 'tickets must be at least 1')
    .max(100_000, 'tickets exceeds maximum allowed quantity'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

import { z } from 'zod';

const Schema = z.object({
  VITE_API_BASE: z.string().default('/api'),
});

export const env = Schema.parse({
  VITE_API_BASE: import.meta.env.VITE_API_BASE,
});

import { config as dotenvConfig } from 'dotenv';
import { z } from 'zod';

dotenvConfig();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  DATABASE_URL: z.string().url(),

  JWT_PRIVATE_KEY: z.string().min(1),
  JWT_PUBLIC_KEY: z.string().min(1),

  REFRESH_COOKIE_DOMAIN: z.string().default('localhost'),
  REFRESH_COOKIE_SECURE: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_LOCAL_ROOT: z.string().default('./.storage'),
  PUBLIC_BASE_URL: z.string().url().default('http://localhost:4000'),
});

function unescapePem(v: string): string {
  return v.replace(/\\n/g, '\n');
}

const raw = EnvSchema.parse(process.env);

export const env = {
  ...raw,
  JWT_PRIVATE_KEY: unescapePem(raw.JWT_PRIVATE_KEY),
  JWT_PUBLIC_KEY: unescapePem(raw.JWT_PUBLIC_KEY),
};

export type Env = typeof env;

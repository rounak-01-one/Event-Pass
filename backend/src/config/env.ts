import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEFAULT_DEV_JWT_SECRET = 'dev-only-jwt-secret-change-in-production';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z
      .string()
      .min(1)
      .default('mongodb://127.0.0.1:27017/event_booking_dev'),
    MONGODB_TEST_URI: z
      .string()
      .min(1)
      .default('mongodb://127.0.0.1:27017/event_booking_test'),
    JWT_SECRET: z.string().min(16).default(DEFAULT_DEV_JWT_SECRET),
    JWT_EXPIRES_IN: z.string().min(1).default('24h'),
    CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV === 'production') {
      if (val.JWT_SECRET === DEFAULT_DEV_JWT_SECRET || val.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message:
            'In production, JWT_SECRET must be explicitly set to a strong secret of at least 32 characters',
        });
      }
      const origins = val.CORS_ORIGIN.split(',').map((o) => o.trim());
      if (origins.includes('*')) {
        ctx.addIssue({
          code: 'custom',
          path: ['CORS_ORIGIN'],
          message: 'In production, CORS_ORIGIN must not contain wildcard *',
        });
      }
    }
  });

export function validateEnv(rawEnv: NodeJS.ProcessEnv) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  return {
    ...parsed.data,
    activeMongoUri:
      parsed.data.NODE_ENV === 'test'
        ? parsed.data.MONGODB_TEST_URI
        : parsed.data.MONGODB_URI,
  };
}

export const env = validateEnv(process.env);

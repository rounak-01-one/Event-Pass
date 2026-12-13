import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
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
  JWT_SECRET: z
    .string()
    .min(16)
    .default('dev-only-jwt-secret-change-in-production'),
  JWT_EXPIRES_IN: z.string().min(1).default('24h'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

export const env = {
  ...parsed.data,
  activeMongoUri:
    parsed.data.NODE_ENV === 'test'
      ? parsed.data.MONGODB_TEST_URI
      : parsed.data.MONGODB_URI,
};

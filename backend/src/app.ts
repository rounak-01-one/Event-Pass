import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env';
import { ErrorCodes } from './constants/errorCodes';
import { errorHandler } from './middleware/errorHandler';
import { createApiRateLimiter, createAuthRateLimiter } from './middleware/rateLimiters';
import authRoutes from './routes/authRoutes';
import bookingRoutes from './routes/bookingRoutes';
import eventRoutes from './routes/eventRoutes';
import { AppError } from './utils/AppError';

export interface CreateAppOptions {
  configureExtraRoutes?: (app: Express) => void;
  enableRateLimit?: boolean;
  authRateLimitMax?: number;
}

export function createApp(
  optionsOrConfigure?: CreateAppOptions | ((app: Express) => void)
): Express {
  const options: CreateAppOptions =
    typeof optionsOrConfigure === 'function'
      ? { configureExtraRoutes: optionsOrConfigure }
      : (optionsOrConfigure ?? {});

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '16kb' }));

  const applyRateLimiting = options.enableRateLimit ?? env.NODE_ENV !== 'test';
  if (applyRateLimiting) {
    app.use('/api/auth', createAuthRateLimiter(options.authRateLimitMax));
    app.use('/api', createApiRateLimiter());
  }

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);

  if (options.configureExtraRoutes) {
    options.configureExtraRoutes(app);
  }

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, ErrorCodes.NOT_FOUND, 'API route not found'));
  });

  app.use(errorHandler);

  return app;
}

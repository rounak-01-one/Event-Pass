import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env';
import { ErrorCodes } from './constants/errorCodes';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import bookingRoutes from './routes/bookingRoutes';
import eventRoutes from './routes/eventRoutes';
import { AppError } from './utils/AppError';

export function createApp(configureExtraRoutes?: (app: Express) => void): Express {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    })
  );
  app.use(express.json());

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

  if (configureExtraRoutes) {
    configureExtraRoutes(app);
  }

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, ErrorCodes.NOT_FOUND, 'API route not found'));
  });

  app.use(errorHandler);

  return app;
}

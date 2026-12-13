import cors from 'cors';
import express, { Express } from 'express';
import mongoose from 'mongoose';
import { env } from './config/env';

export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: env.CORS_ORIGIN,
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

  return app;
}

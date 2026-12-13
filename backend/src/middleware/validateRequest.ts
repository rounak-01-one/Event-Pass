import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AppError } from '../utils/AppError';

export function validateBody<Output, Input = unknown>(
  schema: z.ZodType<Output, z.ZodTypeDef, Input>
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      next(new AppError(400, 'VALIDATION_ERROR', 'Validation failed', details));
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<Output, Input = unknown>(
  schema: z.ZodType<Output, z.ZodTypeDef, Input>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters', details));
      return;
    }
    res.locals.validatedQuery = parsed.data;
    next();
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const value = req.params[paramName];
    if (typeof value !== 'string' || !mongoose.Types.ObjectId.isValid(value)) {
      next(new AppError(400, 'INVALID_ID', `Invalid ${paramName} parameter`));
      return;
    }
    next();
  };
}

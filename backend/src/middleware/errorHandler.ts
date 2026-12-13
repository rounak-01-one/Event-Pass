import { NextFunction, Request, Response } from 'express';
import { ErrorCodes } from '../constants/errorCodes';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (isDuplicateKeyError(err)) {
    res.status(409).json({
      success: false,
      error: {
        code: ErrorCodes.DUPLICATE_RESOURCE,
        message: 'A resource with the same unique identifier already exists',
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status: number }).status === 400) {
    res.status(400).json({
      success: false,
      error: {
        code: ErrorCodes.INVALID_JSON,
        message: 'Malformed JSON request body',
      },
    });
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status: number }).status === 413
  ) {
    res.status(413).json({
      success: false,
      error: {
        code: ErrorCodes.PAYLOAD_TOO_LARGE,
        message: 'Request payload exceeds maximum allowed size',
      },
    });
    return;
  }

  res.status(500).json({
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_SERVER_ERROR,
      message: 'An unexpected error occurred',
    },
  });
}

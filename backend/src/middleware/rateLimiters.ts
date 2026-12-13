import { rateLimit } from 'express-rate-limit';
import { ErrorCodes } from '../constants/errorCodes';

export function createAuthRateLimiter(maxRequests = 20) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: ErrorCodes.RATE_LIMIT_EXCEEDED,
        message: 'Too many authentication attempts, please try again later',
      },
    },
  });
}

export function createApiRateLimiter(maxRequests = 300) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: ErrorCodes.RATE_LIMIT_EXCEEDED,
        message: 'Too many requests, please try again later',
      },
    },
  });
}

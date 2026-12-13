import { NextFunction, Request, Response } from 'express';
import { ErrorCodes } from '../constants/errorCodes';
import { UserRole } from '../types/express';
import { AppError } from '../utils/AppError';
import { verifyAuthToken } from '../utils/jwt';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(
      new AppError(401, ErrorCodes.UNAUTHORIZED, 'Authentication token is missing or invalid')
    );
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError(401, ErrorCodes.UNAUTHORIZED, 'Authentication token is missing'));
    return;
  }

  const user = verifyAuthToken(token);
  if (!user) {
    next(
      new AppError(
        401,
        ErrorCodes.UNAUTHORIZED,
        'Authentication token is invalid or expired'
      )
    );
    return;
  }

  req.user = user;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, ErrorCodes.UNAUTHORIZED, 'Authentication required'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          ErrorCodes.FORBIDDEN,
          'You do not have permission to perform this action'
        )
      );
      return;
    }

    next();
  };
}

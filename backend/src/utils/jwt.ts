import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { AuthUser, UserRole } from '../types/express';

export const JWT_ISSUER = 'event-booking-api';
export const JWT_AUDIENCE = 'event-booking-client';

interface RawJwtPayload {
  sub?: unknown;
  role?: unknown;
  email?: unknown;
}

function isValidRole(role: unknown): role is UserRole {
  return role === 'user' || role === 'admin';
}

export function signAuthToken(
  user: AuthUser,
  expiresIn: jwt.SignOptions['expiresIn'] = env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']
): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn,
    }
  );
}

export function verifyAuthToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as RawJwtPayload;

    if (
      typeof decoded.sub !== 'string' ||
      !mongoose.Types.ObjectId.isValid(decoded.sub) ||
      !isValidRole(decoded.role) ||
      typeof decoded.email !== 'string' ||
      decoded.email.length === 0
    ) {
      return null;
    }

    return {
      id: decoded.sub,
      role: decoded.role,
      email: decoded.email,
    };
  } catch {
    return null;
  }
}

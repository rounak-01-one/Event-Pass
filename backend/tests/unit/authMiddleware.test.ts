import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env';
import { authenticate, requireRole } from '../../src/middleware/authMiddleware';
import { AppError } from '../../src/utils/AppError';

function mockRes(): Response {
  return {} as Response;
}

describe('Auth Middleware (Unit)', () => {
  it('passes an AppError(401) to next when Authorization header is missing', () => {
    const req = { headers: {} } as Request;
    const next = vi.fn() as unknown as NextFunction;

    authenticate(req, mockRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
  });

  it('passes an AppError(401) when Bearer scheme is malformed', () => {
    const req = { headers: { authorization: 'Basic abc123' } } as Request;
    const next = vi.fn() as unknown as NextFunction;

    authenticate(req, mockRes(), next);

    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
  });

  it('attaches req.user and calls next() with no args for valid JWT', () => {
    const token = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', role: 'admin', email: 'admin@test.com' },
      env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = vi.fn() as unknown as NextFunction;

    authenticate(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user).toEqual({
      id: '507f1f77bcf86cd799439011',
      role: 'admin',
      email: 'admin@test.com',
    });
  });

  it('requireRole rejects unauthorized roles with AppError(403)', () => {
    const middleware = requireRole('admin');
    const req = {
      user: { id: '123', role: 'user', email: 'u@test.com' },
    } as Request;
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, mockRes(), next);

    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(403);
  });
});

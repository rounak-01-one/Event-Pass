import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/db';
import { env } from '../../src/config/env';
import { authenticate, requireRole } from '../../src/middleware/authMiddleware';
import { errorHandler } from '../../src/middleware/errorHandler';
import { User } from '../../src/models/User';
import { seedAdmin } from '../../src/scripts/seedAdmin';

describe('Authentication & Authorization API (TDD)', () => {
  const app = createApp();

  // Mount protected test probe routes on the app instance to verify middleware over HTTP
  const probeRouter = express.Router();
  probeRouter.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ success: true, data: { user: req.user } });
  });
  probeRouter.get('/admin-only', authenticate, requireRole('admin'), (_req, res) => {
    res.status(200).json({ success: true, data: { adminAccess: true } });
  });
  app.use('/api/_test', probeRouter);
  app.use(errorHandler);

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    await User.deleteMany({});
    await disconnectDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('registers a regular user by default, hashes password, and omits passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'StrongPassword123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.data.user.id).toBeDefined();
      expect(res.body.data.user.password).toBeUndefined();
      expect(res.body.data.user.passwordHash).toBeUndefined();

      const stored = await User.findOne({ email: 'alice@example.com' }).lean();
      expect(stored).not.toBeNull();
      expect(stored!.passwordHash).toBeDefined();
      expect(stored!.passwordHash).not.toBe('StrongPassword123');
    });

    it('ignores client-supplied role and enforces role="user" on public registration', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'StrongPassword123',
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('user');
    });

    it('rejects duplicate email registration with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'StrongPassword123',
      });

      const dupRes = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'AnotherPassword123',
      });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.success).toBe(false);
      expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('rejects missing fields, invalid email, and short password with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'CorrectPassword123',
      });
    });

    it('returns JWT and safe user info on valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'CorrectPassword123',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.data.token).toBe('string');
      expect(res.body.data.user).toMatchObject({
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'user',
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects wrong password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects unknown email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'CorrectPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('Protected Routes & Role Authorization', () => {
    it('rejects missing Authorization header with 401', async () => {
      const res = await request(app).get('/api/_test/protected');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects invalid or expired JWT with 401', async () => {
      const invalidRes = await request(app)
        .get('/api/_test/protected')
        .set('Authorization', 'Bearer not.a.valid.jwt');
      expect(invalidRes.status).toBe(401);

      const expiredToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439011', role: 'user', email: 'a@b.com' },
        env.JWT_SECRET,
        { expiresIn: -10 }
      );
      const expiredRes = await request(app)
        .get('/api/_test/protected')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });

    it('allows regular user on protected route but denies admin route with 403', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Regular User',
        email: 'user@example.com',
        password: 'Password123!',
      });
      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'user@example.com',
        password: 'Password123!',
      });
      const token = loginRes.body.data.token;

      const protectedRes = await request(app)
        .get('/api/_test/protected')
        .set('Authorization', `Bearer ${token}`);
      expect(protectedRes.status).toBe(200);
      expect(protectedRes.body.data.user.role).toBe('user');

      const adminRes = await request(app)
        .get('/api/_test/admin-only')
        .set('Authorization', `Bearer ${token}`);
      expect(adminRes.status).toBe(403);
      expect(adminRes.body.error.code).toBe('FORBIDDEN');
    });

    it('seeds an admin idempotently and grants admin access after login', async () => {
      await seedAdmin({
        name: 'System Admin',
        email: 'admin@example.com',
        password: 'AdminPassword123!',
      });
      // Calling again should be idempotent (no duplicate key error)
      await seedAdmin({
        name: 'System Admin',
        email: 'admin@example.com',
        password: 'AdminPassword123!',
      });

      const count = await User.countDocuments({ email: 'admin@example.com' });
      expect(count).toBe(1);

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPassword123!',
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.role).toBe('admin');

      const adminRes = await request(app)
        .get('/api/_test/admin-only')
        .set('Authorization', `Bearer ${loginRes.body.data.token}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.adminAccess).toBe(true);
    });
  });
});

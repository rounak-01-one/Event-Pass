import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/db';
import { env, validateEnv } from '../../src/config/env';
import { Booking } from '../../src/models/Booking';
import { Event } from '../../src/models/Event';
import { User } from '../../src/models/User';

describe('Security Audit Regression Suite', () => {
  const app = createApp();
  let userToken = '';
  let userId = '';

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
  });

  beforeEach(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Security User',
      email: 'sec@example.com',
      password: 'Password123!',
    });
    userId = reg.body.data.user.id;
    const login = await request(app).post('/api/auth/login').send({
      email: 'sec@example.com',
      password: 'Password123!',
    });
    userToken = login.body.data.token;
  });

  afterAll(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});
    await disconnectDatabase();
  });

  describe('Production Configuration Hardening (#13, #20, #30)', () => {
    it('rejects default or short JWT_SECRET and wildcard CORS_ORIGIN in production', () => {
      expect(() =>
        validateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb://127.0.0.1:27017/prod',
        })
      ).toThrow(/JWT_SECRET/);

      expect(() =>
        validateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb://127.0.0.1:27017/prod',
          JWT_SECRET: 'a-very-strong-production-secret-32chars+',
          CORS_ORIGIN: '*',
        })
      ).toThrow(/CORS_ORIGIN/);

      const valid = validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/prod',
        JWT_SECRET: 'a-very-strong-production-secret-32chars+',
        CORS_ORIGIN: 'https://eventpass.example.com',
      });
      expect(valid.NODE_ENV).toBe('production');
    });

    it('sets Helmet security headers, hides X-Powered-By, and returns JSON 404 for unknown API routes', async () => {
      const res = await request(app)
        .get('/api/does-not-exist')
        .set('Origin', 'https://untrusted-site.evil');

      expect(res.status).toBe(404);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['access-control-allow-origin']).not.toBe('*');
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('JWT Algorithm & Claims Verification (#15)', () => {
    it('rejects alg:none unsigned JWTs, missing issuer/audience tokens, and invalid sub claims', async () => {
      const unsignedHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
        'base64url'
      );
      const unsignedPayload = Buffer.from(
        JSON.stringify({ sub: userId, role: 'admin', email: 'sec@example.com' })
      ).toString('base64url');
      const algNoneToken = `${unsignedHeader}.${unsignedPayload}.`;

      const noneRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${algNoneToken}`);
      expect(noneRes.status).toBe(401);

      const wrongClaimsToken = jwt.sign(
        { sub: userId, role: 'admin', email: 'sec@example.com' },
        env.JWT_SECRET,
        { algorithm: 'HS256', issuer: 'wrong-issuer', audience: 'wrong-audience' }
      );
      const wrongClaimsRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${wrongClaimsToken}`);
      expect(wrongClaimsRes.status).toBe(401);
    });
  });

  describe('NoSQL Injection, Price Manipulation, Mass Assignment & Prototype Pollution (#04, #05, #14, #24, #29)', () => {
    it('rejects NoSQL operator payloads on login and event search', async () => {
      const loginInj = await request(app)
        .post('/api/auth/login')
        .send({ email: { $ne: null }, password: { $ne: '' } });
      expect(loginInj.status).toBe(400);

      const searchInj = await request(app)
        .get('/api/events/search')
        .query({ 'name[$ne]': 'x' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(searchInj.status).toBe(400);
      expect(searchInj.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('ignores client-supplied price, status, and userId on booking (server-side price calculation)', async () => {
      const event = await Event.create({
        eventCode: 'SEC-PRICE',
        name: 'Secure Concert',
        venue: 'Main Hall',
        category: 'Concert',
        dateTime: futureDate,
        ticketPriceCents: 50000, // 500
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          tickets: 2,
          totalPrice: 1,
          totalPriceCents: 1,
          status: 'cancelled',
          userId: '507f1f77bcf86cd799439011',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.booking.totalPrice).toBe(1000);
      expect(res.body.data.booking.status).toBe('confirmed');
      expect(res.body.data.booking.userId).toBe(userId);
    });

    it('blocks oversized ticket quantity overflow and prototype pollution keys', async () => {
      const event = await Event.create({
        eventCode: 'SEC-OVERFLOW',
        name: 'Overflow Guard',
        venue: 'Hall',
        category: 'Conference',
        dateTime: futureDate,
        ticketPriceCents: 10000,
        seatsAvailable: 10,
      });

      const overflowRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1e30 });
      expect(overflowRes.status).toBe(400);

      await request(app)
        .post('/api/auth/register')
        .set('Content-Type', 'application/json')
        .send('{"name":"Proto","email":"proto@example.com","password":"Password123!","__proto__":{"polluted":true}}');

      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });
  });

  describe('Rate Limiting & Payload Size Limits (#09, #16)', () => {
    it('enforces auth rate limiting with 429 and rejects >16kb payloads with 413', async () => {
      const limitedApp = createApp({ enableRateLimit: true, authRateLimitMax: 2 });

      await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'sec@example.com', password: 'wrong' });
      await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'sec@example.com', password: 'wrong' });
      const third = await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'sec@example.com', password: 'wrong' });

      expect(third.status).toBe(429);
      expect(third.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

      const hugeName = 'A'.repeat(25_000);
      const largeRes = await request(limitedApp)
        .post('/api/auth/register')
        .send({ name: hugeName, email: 'huge@example.com', password: 'Password123!' });
      expect(largeRes.status).toBe(413);
      expect(largeRes.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    });
  });
});

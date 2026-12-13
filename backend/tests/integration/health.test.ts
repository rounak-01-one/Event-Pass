import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/db';
import { env } from '../../src/config/env';

describe('Health endpoint & MongoDB connection', () => {
  const app = createApp();

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('returns 200 and reports connected MongoDB state', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        dbState: 'connected',
      },
    });
  });
});

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/db';
import { env } from '../../src/config/env';
import { Event } from '../../src/models/Event';
import { User } from '../../src/models/User';
import { seedAdmin } from '../../src/scripts/seedAdmin';

describe('Event Management & Search API (TDD)', () => {
  const app = createApp();
  let adminToken = '';
  let userToken = '';

  const futureDate = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number): string =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
  });

  beforeEach(async () => {
    await Event.deleteMany({});
    await User.deleteMany({});

    await seedAdmin({
      name: 'Admin User',
      email: 'admin@events.test',
      password: 'AdminPassword123!',
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@events.test',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@events.test',
      password: 'UserPassword123!',
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@events.test',
      password: 'UserPassword123!',
    });
    userToken = userLogin.body.data.token;
  });

  afterAll(async () => {
    await Event.deleteMany({});
    await User.deleteMany({});
    await disconnectDatabase();
  });

  describe('POST /api/events (Admin only)', () => {
    it('creates an event with valid data and normalizes eventCode', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'rock-2027',
          name: 'Rock Night Live',
          venue: 'Mumbai Arena',
          category: 'Concert',
          dateTime: futureDate(10),
          ticketPrice: 499.5,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toMatchObject({
        eventCode: 'ROCK-2027',
        name: 'Rock Night Live',
        venue: 'Mumbai Arena',
        category: 'Concert',
        ticketPrice: 499.5,
        seatsAvailable: 100,
      });
      expect(res.body.data.event.id).toBeDefined();
    });

    it('rejects regular user creating an event with 403 (BR-12)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'USER-EVT',
          name: 'Unauthorized Event',
          venue: 'Hall A',
          category: 'Conference',
          dateTime: futureDate(5),
          ticketPrice: 100,
          seatsAvailable: 10,
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects duplicate eventCode with 409 (BR-01)', async () => {
      const payload = {
        eventCode: 'CONF-01',
        name: 'Tech Summit',
        venue: 'Bengaluru Center',
        category: 'Conference',
        dateTime: futureDate(15),
        ticketPrice: 250,
        seatsAvailable: 50,
      };

      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(first.status).toBe(201);

      const second = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, eventCode: 'conf-01', name: 'Duplicate Code Event' });
      expect(second.status).toBe(409);
      expect(second.body.error.code).toBe('EVENT_CODE_EXISTS');
    });

    it('rejects negative price or non-integer/negative seats with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-01',
          name: 'Bad Event',
          venue: 'Nowhere',
          category: 'Sports',
          dateTime: futureDate(5),
          ticketPrice: -10,
          seatsAvailable: 12.5,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events (Protected upcoming list)', () => {
    it('requires authentication (401 without token or with invalid token)', async () => {
      const missingRes = await request(app).get('/api/events');
      expect(missingRes.status).toBe(401);

      const invalidRes = await request(app)
        .get('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(invalidRes.status).toBe(401);
    });

    it('returns only upcoming events sorted by dateTime and excludes past events', async () => {
      await Event.create([
        {
          eventCode: 'PAST-01',
          name: 'Past Concert',
          venue: 'Old Hall',
          category: 'Concert',
          dateTime: new Date(pastDate(2)),
          ticketPriceCents: 10000,
          seatsAvailable: 20,
        },
        {
          eventCode: 'UP-02',
          name: 'Later Event',
          venue: 'Stadium B',
          category: 'Sports',
          dateTime: new Date(futureDate(20)),
          ticketPriceCents: 20000,
          seatsAvailable: 40,
        },
        {
          eventCode: 'UP-01',
          name: 'Soon Event',
          venue: 'Theater A',
          category: 'Theatre',
          dateTime: new Date(futureDate(3)),
          ticketPriceCents: 15000,
          seatsAvailable: 0,
        },
      ]);

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(2);
      expect(res.body.data.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-01',
        'UP-02',
      ]);
    });

    it('returns empty array when no upcoming events exist', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.events).toEqual([]);
    });
  });

  describe('GET /api/events/search (Protected multi-filter search)', () => {
    beforeEach(async () => {
      await Event.create([
        {
          eventCode: 'S-01',
          name: 'Indie Rock Festival',
          venue: 'Mumbai Dome',
          category: 'Concert',
          dateTime: new Date(futureDate(5)),
          ticketPriceCents: 50000,
          seatsAvailable: 100,
        },
        {
          eventCode: 'S-02',
          name: 'JS Conf India',
          venue: 'Bengaluru Convention',
          category: 'Conference',
          dateTime: new Date(futureDate(15)),
          ticketPriceCents: 150000,
          seatsAvailable: 200,
        },
        {
          eventCode: 'S-03',
          name: 'Acoustic Night',
          venue: 'Mumbai Studio',
          category: 'Concert',
          dateTime: new Date(futureDate(25)),
          ticketPriceCents: 30000,
          seatsAvailable: 50,
        },
        {
          eventCode: 'S-PAST',
          name: 'Old Rock Show',
          venue: 'Mumbai Dome',
          category: 'Concert',
          dateTime: new Date(pastDate(1)),
          ticketPriceCents: 40000,
          seatsAvailable: 50,
        },
      ]);
    });

    it('combines name, venue, category, date range, and price range filters', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({
          venue: 'mumbai',
          category: 'concert',
          minPrice: '400',
          maxPrice: '600',
          startDate: futureDate(1),
          endDate: futureDate(10),
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.events[0].eventCode).toBe('S-01');
    });

    it('supports single partial name filter and returns empty array on no match', async () => {
      const matchRes = await request(app)
        .get('/api/events/search')
        .query({ name: 'acoustic' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(matchRes.status).toBe(200);
      expect(matchRes.body.data.events).toHaveLength(1);
      expect(matchRes.body.data.events[0].eventCode).toBe('S-03');

      const emptyRes = await request(app)
        .get('/api/events/search')
        .query({ name: 'nonexistent-xyz' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body.data.events).toEqual([]);
    });

    it('rejects invalid date range or invalid price range with 400', async () => {
      const badDateRes = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureDate(20), endDate: futureDate(5) })
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDateRes.status).toBe(400);

      const badPriceRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '500', maxPrice: '100' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPriceRes.status).toBe(400);

      const malformedDateRes = await request(app)
        .get('/api/events/search')
        .query({ startDate: 'not-a-date' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(malformedDateRes.status).toBe(400);

      const negativePriceRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '-5' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(negativePriceRes.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id, DELETE /api/events/:id, POST /api/events/:id/add-seats', () => {
    let eventAId = '';
    let eventBId = '';

    beforeEach(async () => {
      const [a, b] = await Event.create([
        {
          eventCode: 'EVT-A',
          name: 'Event Alpha',
          venue: 'Venue A',
          category: 'Theatre',
          dateTime: new Date(futureDate(7)),
          ticketPriceCents: 20000,
          seatsAvailable: 30,
        },
        {
          eventCode: 'EVT-B',
          name: 'Event Beta',
          venue: 'Venue B',
          category: 'Sports',
          dateTime: new Date(futureDate(8)),
          ticketPriceCents: 35000,
          seatsAvailable: 40,
        },
      ]);
      eventAId = a._id.toString();
      eventBId = b._id.toString();
    });

    it('allows updating an event with its own unchanged eventCode', async () => {
      const res = await request(app)
        .put(`/api/events/${eventAId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-A',
          name: 'Event Alpha Updated',
          ticketPrice: 250,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.event.name).toBe('Event Alpha Updated');
      expect(res.body.data.event.ticketPrice).toBe(250);
    });

    it('rejects updating an event to another event’s eventCode with 409', async () => {
      const res = await request(app)
        .put(`/api/events/${eventAId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-B' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_CODE_EXISTS');
    });

    it('returns 400 for malformed IDs and 404 for unknown event IDs across update, delete, and add-seats', async () => {
      const badPutRes = await request(app)
        .put('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'X' });
      expect(badPutRes.status).toBe(400);

      const badDelRes = await request(app)
        .delete('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(badDelRes.status).toBe(400);

      const badAddRes = await request(app)
        .post('/api/events/not-a-valid-id/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(badAddRes.status).toBe(400);

      const missingPutRes = await request(app)
        .put('/api/events/507f1f77bcf86cd799439011')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Missing' });
      expect(missingPutRes.status).toBe(404);

      const missingAddRes = await request(app)
        .post('/api/events/507f1f77bcf86cd799439011/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(missingAddRes.status).toBe(404);

      const missingRes = await request(app)
        .delete('/api/events/507f1f77bcf86cd799439011')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(404);
    });

    it('adds seats incrementally (not replacing) and rejects invalid seat counts', async () => {
      const addRes = await request(app)
        .post(`/api/events/${eventAId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(addRes.status).toBe(200);
      expect(addRes.body.data.event.seatsAvailable).toBe(80);

      for (const invalidPayload of [
        { seats: 0 },
        { seats: -5 },
        { seats: 5.5 },
        { seats: '10' },
        {},
      ]) {
        const res = await request(app)
          .post(`/api/events/${eventAId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(invalidPayload);
        expect(res.status).toBe(400);
      }
    });

    it('blocks regular users from update, delete, and add-seats with 403', async () => {
      const putRes = await request(app)
        .put(`/api/events/${eventAId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hack' });
      expect(putRes.status).toBe(403);

      const delRes = await request(app)
        .delete(`/api/events/${eventAId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(delRes.status).toBe(403);

      const addRes = await request(app)
        .post(`/api/events/${eventAId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(addRes.status).toBe(403);
    });

    it('deletes an event when it has no bookings', async () => {
      const delRes = await request(app)
        .delete(`/api/events/${eventBId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delRes.status).toBe(200);
      const found = await Event.findById(eventBId);
      expect(found).toBeNull();
    });
  });
});

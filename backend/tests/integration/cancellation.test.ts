import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/db';
import { env } from '../../src/config/env';
import { Booking } from '../../src/models/Booking';
import { Event } from '../../src/models/Event';
import { User } from '../../src/models/User';

describe('Booking History & Atomic Cancellation API (TDD)', () => {
  const app = createApp();
  let userOneToken = '';
  let userTwoToken = '';
  let userOneId = '';
  let userTwoId = '';

  const futureDate = (daysAhead: number): Date =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  const pastDate = (daysAgo: number): Date =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
  });

  beforeEach(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});

    const r1 = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@cancel.test',
      password: 'Password123!',
    });
    userOneId = r1.body.data.user.id;
    const l1 = await request(app).post('/api/auth/login').send({
      email: 'alice@cancel.test',
      password: 'Password123!',
    });
    userOneToken = l1.body.data.token;

    const r2 = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@cancel.test',
      password: 'Password123!',
    });
    userTwoId = r2.body.data.user.id;
    const l2 = await request(app).post('/api/auth/login').send({
      email: 'bob@cancel.test',
      password: 'Password123!',
    });
    userTwoToken = l2.body.data.token;
  });

  afterAll(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});
    await disconnectDatabase();
  });

  describe('GET /api/bookings/me', () => {
    it('requires authentication (401 without or with invalid token)', async () => {
      const missingRes = await request(app).get('/api/bookings/me');
      expect(missingRes.status).toBe(401);

      const badTokenRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', 'Bearer bad.jwt.token');
      expect(badTokenRes.status).toBe(401);
    });

    it('returns empty list when user has no bookings', async () => {
      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.bookings).toEqual([]);
    });

    it('returns only authenticated user bookings even if another userId query is supplied', async () => {
      const event = await Event.create({
        eventCode: 'MY-01',
        name: 'Cloud Conf',
        venue: 'Expo Center',
        category: 'Conference',
        dateTime: futureDate(10),
        ticketPriceCents: 30000,
        seatsAvailable: 50,
      });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 3 });

      const res = await request(app)
        .get(`/api/bookings/me?userId=${userTwoId}`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.bookings).toHaveLength(1);
      expect(res.body.data.bookings[0]).toMatchObject({
        userId: userOneId,
        tickets: 2,
        totalPrice: 600,
        status: 'confirmed',
        event: {
          eventCode: 'MY-01',
          name: 'Cloud Conf',
          venue: 'Expo Center',
        },
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels own upcoming booking, preserves record as cancelled, and restores seats (BR-11)', async () => {
      const event = await Event.create({
        eventCode: 'CN-01',
        name: 'Symphony Night',
        venue: 'Opera House',
        category: 'Concert',
        dateTime: futureDate(5),
        ticketPriceCents: 20000,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.booking.status).toBe('cancelled');
      expect(cancelRes.body.data.seatsAvailable).toBe(10);

      const storedBooking = await Booking.findById(bookingId);
      expect(storedBooking).not.toBeNull();
      expect(storedBooking!.status).toBe('cancelled');

      const storedEvent = await Event.findById(event._id);
      expect(storedEvent!.seatsAvailable).toBe(10);
    });

    it('prevents another user from cancelling someone else’s booking (BR-08)', async () => {
      const event = await Event.create({
        eventCode: 'CN-OWNER',
        name: 'Jazz Fest',
        venue: 'Club',
        category: 'Concert',
        dateTime: futureDate(6),
        ticketPriceCents: 15000,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);

      expect(cancelRes.status).toBe(403);
      expect(cancelRes.body.error.code).toBe('FORBIDDEN');

      const stored = await Booking.findById(bookingId);
      expect(stored!.status).toBe('confirmed');
      const storedEvent = await Event.findById(event._id);
      expect(storedEvent!.seatsAvailable).toBe(8);
    });

    it('rejects cancelling a booking after the event has already started (BR-09)', async () => {
      const startedEvent = await Event.create({
        eventCode: 'CN-PAST',
        name: 'Started Event',
        venue: 'Hall',
        category: 'Theatre',
        dateTime: pastDate(1),
        ticketPriceCents: 10000,
        seatsAvailable: 10,
      });

      const booking = await Booking.create({
        userId: userOneId,
        eventId: startedEvent._id,
        tickets: 2,
        totalPriceCents: 20000,
        bookedAt: pastDate(3),
        status: 'confirmed',
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(cancelRes.status).toBe(409);
      expect(cancelRes.body.error.code).toBe('EVENT_ALREADY_STARTED');

      const storedEvent = await Event.findById(startedEvent._id);
      expect(storedEvent!.seatsAvailable).toBe(10);
    });

    it('rejects cancelling an already cancelled booking and never restores seats twice (BR-10)', async () => {
      const event = await Event.create({
        eventCode: 'CN-TWICE',
        name: 'Comedy Special',
        venue: 'Theater',
        category: 'Theatre',
        dateTime: futureDate(7),
        ticketPriceCents: 12000,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.data.booking.id;

      const firstCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(firstCancel.status).toBe(200);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

      const storedEvent = await Event.findById(event._id);
      expect(storedEvent!.seatsAvailable).toBe(10);
    });

    it('handles concurrent cancellation requests atomically and restores seats only once', async () => {
      const event = await Event.create({
        eventCode: 'CN-RACE',
        name: 'Concurrent Cancel Show',
        venue: 'Arena',
        category: 'Sports',
        dateTime: futureDate(9),
        ticketPriceCents: 18000,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking.id;

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userOneToken}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userOneToken}`),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const storedEvent = await Event.findById(event._id);
      expect(storedEvent!.seatsAvailable).toBe(10);
    });

    it('returns 400 for malformed booking ID and 404 for unknown booking ID', async () => {
      const badId = await request(app)
        .post('/api/bookings/bad-id/cancel')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(badId.status).toBe(400);

      const notFound = await request(app)
        .post('/api/bookings/507f1f77bcf86cd799439011/cancel')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(notFound.status).toBe(404);
    });
  });
});

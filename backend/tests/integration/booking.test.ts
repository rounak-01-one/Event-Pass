import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/db';
import { env } from '../../src/config/env';
import { Booking } from '../../src/models/Booking';
import { Event } from '../../src/models/Event';
import { User } from '../../src/models/User';
import { seedAdmin } from '../../src/scripts/seedAdmin';

describe('Ticket Booking Engine & Concurrency Safety (TDD)', () => {
  const app = createApp();
  let adminToken = '';
  let userOneToken = '';
  let userTwoToken = '';
  let userOneId = '';

  const futureDate = (daysAhead: number): Date =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  const pastDate = (daysAgo: number): Date =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});

    await seedAdmin({
      name: 'Admin',
      email: 'admin@booking.test',
      password: 'AdminPassword123!',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@booking.test',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.data.token;

    const reg1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'user1@booking.test',
      password: 'Password123!',
    });
    userOneId = reg1.body.data.user.id;
    const login1 = await request(app).post('/api/auth/login').send({
      email: 'user1@booking.test',
      password: 'Password123!',
    });
    userOneToken = login1.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'user2@booking.test',
      password: 'Password123!',
    });
    const login2 = await request(app).post('/api/auth/login').send({
      email: 'user2@booking.test',
      password: 'Password123!',
    });
    userTwoToken = login2.body.data.token;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});
    await disconnectDatabase();
  });

  it('requires authentication to book tickets (401)', async () => {
    const event = await Event.create({
      eventCode: 'BK-AUTH',
      name: 'Auth Event',
      venue: 'Hall',
      category: 'Concert',
      dateTime: futureDate(5),
      ticketPriceCents: 10000,
      seatsAvailable: 10,
    });

    const res = await request(app)
      .post(`/api/events/${event._id}/book`)
      .send({ tickets: 1 });

    expect(res.status).toBe(401);
  });

  it('books valid tickets, persists booking record, and decrements seats (BR-06)', async () => {
    const event = await Event.create({
      eventCode: 'BK-01',
      name: 'Jazz Evening',
      venue: 'Blue Note',
      category: 'Concert',
      dateTime: futureDate(7),
      ticketPriceCents: 25050, // 250.50
      seatsAvailable: 10,
    });

    const res = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.seatsAvailable).toBe(7);
    expect(res.body.data.booking).toMatchObject({
      userId: userOneId,
      eventId: event._id.toString(),
      tickets: 3,
      totalPrice: 751.5,
      status: 'confirmed',
    });
    expect(res.body.data.booking.bookedAt).toBeDefined();

    const updatedEvent = await Event.findById(event._id);
    expect(updatedEvent!.seatsAvailable).toBe(7);
  });

  it('allows booking exact remaining seats and rejects 1 more than remaining (BR-04)', async () => {
    const event = await Event.create({
      eventCode: 'BK-EXACT',
      name: 'Limited Show',
      venue: 'Club 1',
      category: 'Theatre',
      dateTime: futureDate(4),
      ticketPriceCents: 10000,
      seatsAvailable: 2,
    });

    const overRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 3 });
    expect(overRes.status).toBe(409);
    expect(overRes.body.error.code).toBe('INSUFFICIENT_SEATS');

    // Seats must remain unchanged after failed booking
    const afterFail = await Event.findById(event._id);
    expect(afterFail!.seatsAvailable).toBe(2);

    const exactRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 2 });
    expect(exactRes.status).toBe(201);
    expect(exactRes.body.data.seatsAvailable).toBe(0);

    // Zero seats remaining rejects further booking
    const soldOutRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userTwoToken}`)
      .send({ tickets: 1 });
    expect(soldOutRes.status).toBe(409);
  });

  it('rejects zero, negative, decimal, string, or missing ticket quantities (BR-02, BR-03)', async () => {
    const event = await Event.create({
      eventCode: 'BK-VAL',
      name: 'Validation Show',
      venue: 'Hall',
      category: 'Conference',
      dateTime: futureDate(5),
      ticketPriceCents: 10000,
      seatsAvailable: 10,
    });

    for (const payload of [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      {},
    ]) {
      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const unchanged = await Event.findById(event._id);
    expect(unchanged!.seatsAvailable).toBe(10);
  });

  it('rejects booking a past/started event (BR-05) and nonexistent/malformed event IDs', async () => {
    const pastEvent = await Event.create({
      eventCode: 'BK-PAST',
      name: 'Past Show',
      venue: 'Old Hall',
      category: 'Concert',
      dateTime: pastDate(1),
      ticketPriceCents: 10000,
      seatsAvailable: 10,
    });

    const pastRes = await request(app)
      .post(`/api/events/${pastEvent._id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(409);
    expect(pastRes.body.error.code).toBe('EVENT_ALREADY_STARTED');

    const missingRes = await request(app)
      .post('/api/events/507f1f77bcf86cd799439011/book')
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 1 });
    expect(missingRes.status).toBe(404);

    const badIdRes = await request(app)
      .post('/api/events/bad-id/book')
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 1 });
    expect(badIdRes.status).toBe(400);
  });

  it('preserves historical booking totalPrice when admin later updates event ticketPrice (BR-07)', async () => {
    const event = await Event.create({
      eventCode: 'BK-PRICE',
      name: 'Dynamic Price Event',
      venue: 'Arena',
      category: 'Sports',
      dateTime: futureDate(10),
      ticketPriceCents: 25000, // 250
      seatsAvailable: 20,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.booking.totalPrice).toBe(500);

    const updateRes = await request(app)
      .put(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 400 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.event.ticketPrice).toBe(400);

    const storedBooking = await Booking.findById(bookRes.body.data.booking.id);
    expect(storedBooking!.totalPriceCents).toBe(50000);
  });

  it('prevents overselling under concurrent booking requests (BR-14)', async () => {
    const event = await Event.create({
      eventCode: 'BK-RACE',
      name: 'Hot Ticket Concert',
      venue: 'Main Stadium',
      category: 'Concert',
      dateTime: futureDate(6),
      ticketPriceCents: 15000,
      seatsAvailable: 3,
    });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 2 }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const finalEvent = await Event.findById(event._id);
    expect(finalEvent!.seatsAvailable).toBe(1);

    const bookings = await Booking.find({ eventId: event._id });
    expect(bookings).toHaveLength(1);
    expect(bookings[0].tickets).toBe(2);
  });

  it('allows only 2 tickets total when 2 seats remain and two users concurrently book 2 tickets each (BR-14)', async () => {
    const event = await Event.create({
      eventCode: 'BK-LAST-TWO',
      name: 'Final Two Seats Show',
      venue: 'Main Arena',
      category: 'Concert',
      dateTime: futureDate(6),
      ticketPriceCents: 20000,
      seatsAvailable: 2,
    });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 2 }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const failedRes = res1.status === 409 ? res1 : res2;
    expect(failedRes.body.error.code).toBe('INSUFFICIENT_SEATS');

    const finalEvent = await Event.findById(event._id);
    expect(finalEvent!.seatsAvailable).toBe(0);

    const bookings = await Booking.find({ eventId: event._id, status: 'confirmed' });
    expect(bookings).toHaveLength(1);
    const totalTicketsBooked = bookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(totalTicketsBooked).toBe(2);
  });

  it('rolls back deducted seats if Booking persistence fails after seat reservation', async () => {
    const event = await Event.create({
      eventCode: 'BK-ROLLBACK',
      name: 'Rollback Test Event',
      venue: 'Hall Z',
      category: 'Conference',
      dateTime: futureDate(8),
      ticketPriceCents: 10000,
      seatsAvailable: 5,
    });

    vi.spyOn(Booking, 'create').mockRejectedValueOnce(new Error('Simulated DB write failure'));

    const res = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(500);

    const eventAfter = await Event.findById(event._id);
    expect(eventAfter!.seatsAvailable).toBe(5);
    expect(await Booking.countDocuments({ eventId: event._id })).toBe(0);
  });

  it('blocks admin from deleting an event that has existing bookings (409)', async () => {
    const event = await Event.create({
      eventCode: 'BK-DEL-GUARD',
      name: 'Booked Event',
      venue: 'Arena',
      category: 'Concert',
      dateTime: futureDate(12),
      ticketPriceCents: 10000,
      seatsAvailable: 10,
    });

    await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 1 });

    const delRes = await request(app)
      .delete(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(409);
    expect(delRes.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await Event.findById(event._id)).not.toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { validateCancellationEligibility } from '../../src/services/bookingService';
import { AppError } from '../../src/utils/AppError';

describe('Cancellation eligibility rules (Unit)', () => {
  const now = new Date('2027-01-10T12:00:00.000Z');
  const futureEvent = new Date('2027-01-11T12:00:00.000Z');
  const pastEvent = new Date('2027-01-10T11:59:59.000Z');

  it('allows owner to cancel confirmed booking before event starts', () => {
    expect(() =>
      validateCancellationEligibility({
        bookingUserId: 'user-1',
        requestUserId: 'user-1',
        status: 'confirmed',
        eventDateTime: futureEvent,
        now,
      })
    ).not.toThrow();
  });

  it('throws 403 FORBIDDEN when another user attempts cancellation (BR-08)', () => {
    expect(() =>
      validateCancellationEligibility({
        bookingUserId: 'user-1',
        requestUserId: 'user-2',
        status: 'confirmed',
        eventDateTime: futureEvent,
        now,
      })
    ).toThrowError(AppError);

    try {
      validateCancellationEligibility({
        bookingUserId: 'user-1',
        requestUserId: 'user-2',
        status: 'confirmed',
        eventDateTime: futureEvent,
        now,
      });
    } catch (err) {
      expect((err as AppError).statusCode).toBe(403);
      expect((err as AppError).code).toBe('FORBIDDEN');
    }
  });

  it('throws 409 EVENT_ALREADY_STARTED when event has started (BR-09)', () => {
    try {
      validateCancellationEligibility({
        bookingUserId: 'user-1',
        requestUserId: 'user-1',
        status: 'confirmed',
        eventDateTime: pastEvent,
        now,
      });
      expect.unreachable();
    } catch (err) {
      expect((err as AppError).statusCode).toBe(409);
      expect((err as AppError).code).toBe('EVENT_ALREADY_STARTED');
    }
  });

  it('throws 409 BOOKING_ALREADY_CANCELLED when already cancelled (BR-10)', () => {
    try {
      validateCancellationEligibility({
        bookingUserId: 'user-1',
        requestUserId: 'user-1',
        status: 'cancelled',
        eventDateTime: futureEvent,
        now,
      });
      expect.unreachable();
    } catch (err) {
      expect((err as AppError).statusCode).toBe(409);
      expect((err as AppError).code).toBe('BOOKING_ALREADY_CANCELLED');
    }
  });
});

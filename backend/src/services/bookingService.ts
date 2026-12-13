import { ErrorCodes } from '../constants/errorCodes';
import { Booking, BookingStatus, IBooking } from '../models/Booking';
import { Event, IEvent } from '../models/Event';
import { AppError } from '../utils/AppError';
import { fromCents } from '../utils/money';

export interface BookingEventSummaryDTO {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
}

export interface BookingDTO {
  id: string;
  userId: string;
  eventId: string;
  event?: BookingEventSummaryDTO;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
}

export interface CancellationEligibilityInput {
  bookingUserId: string;
  requestUserId: string;
  status: BookingStatus;
  eventDateTime: Date;
  now?: Date;
}

export function calculateTotalPriceCents(ticketPriceCents: number, tickets: number): number {
  if (!Number.isInteger(ticketPriceCents) || ticketPriceCents < 0) {
    throw new Error('ticketPriceCents must be a non-negative integer');
  }
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new Error('tickets must be a positive integer');
  }
  return ticketPriceCents * tickets;
}

export function validateCancellationEligibility({
  bookingUserId,
  requestUserId,
  status,
  eventDateTime,
  now = new Date(),
}: CancellationEligibilityInput): void {
  if (bookingUserId !== requestUserId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, 'You can only cancel your own bookings');
  }
  if (status === 'cancelled') {
    throw new AppError(
      409,
      ErrorCodes.BOOKING_ALREADY_CANCELLED,
      'This booking has already been cancelled'
    );
  }
  if (eventDateTime.getTime() <= now.getTime()) {
    throw new AppError(
      409,
      ErrorCodes.EVENT_ALREADY_STARTED,
      'Cannot cancel a booking after the event has started'
    );
  }
}

function isPopulatedEvent(val: unknown): val is IEvent {
  return typeof val === 'object' && val !== null && 'eventCode' in val && '_id' in val;
}

export function toBookingDTO(booking: IBooking, eventDoc?: IEvent | null): BookingDTO {
  const populated = isPopulatedEvent(booking.eventId) ? booking.eventId : undefined;
  const resolvedEvent = eventDoc ?? populated;
  const rawEventId = populated ? populated._id.toString() : booking.eventId.toString();

  return {
    id: booking._id.toString(),
    userId: booking.userId.toString(),
    eventId: rawEventId,
    ...(resolvedEvent
      ? {
          event: {
            id: resolvedEvent._id.toString(),
            eventCode: resolvedEvent.eventCode,
            name: resolvedEvent.name,
            venue: resolvedEvent.venue,
            category: resolvedEvent.category,
            dateTime: resolvedEvent.dateTime,
            ticketPrice: fromCents(resolvedEvent.ticketPriceCents),
          },
        }
      : {}),
    tickets: booking.tickets,
    totalPrice: fromCents(booking.totalPriceCents),
    bookedAt: booking.bookedAt,
    status: booking.status,
  };
}

export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number,
  now: Date = new Date()
): Promise<{ booking: BookingDTO; seatsAvailable: number }> {

  const updatedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      dateTime: { $gt: now },
      seatsAvailable: { $gte: tickets },
    },
    { $inc: { seatsAvailable: -tickets } },
    { returnDocument: 'after' }
  );

  if (!updatedEvent) {
    const existing = await Event.findById(eventId);
    if (!existing) {
      throw new AppError(404, ErrorCodes.EVENT_NOT_FOUND, 'Event not found');
    }
    if (existing.dateTime.getTime() <= now.getTime()) {
      throw new AppError(
        409,
        ErrorCodes.EVENT_ALREADY_STARTED,
        'Cannot book tickets for an event that has already started'
      );
    }
    throw new AppError(
      409,
      ErrorCodes.INSUFFICIENT_SEATS,
      'Not enough seats available for this event'
    );
  }

  const totalPriceCents = calculateTotalPriceCents(updatedEvent.ticketPriceCents, tickets);

  try {
    const booking = await Booking.create({
      userId,
      eventId,
      tickets,
      totalPriceCents,
      bookedAt: new Date(),
      status: 'confirmed',
    });

    return {
      booking: toBookingDTO(booking, updatedEvent),
      seatsAvailable: updatedEvent.seatsAvailable,
    };
  } catch (err) {
    // Compensating rollback ensures seats are never lost if booking creation fails
    await Event.updateOne({ _id: eventId }, { $inc: { seatsAvailable: tickets } });
    throw err;
  }
}

export async function getMyBookings(userId: string): Promise<BookingDTO[]> {
  const bookings = await Booking.find({ userId })
    .populate('eventId')
    .sort({ bookedAt: -1 });
  return bookings.map((b) => toBookingDTO(b));
}

export async function cancelBooking(
  userId: string,
  bookingId: string,
  now: Date = new Date()
): Promise<{ booking: BookingDTO; seatsAvailable: number }> {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError(404, ErrorCodes.BOOKING_NOT_FOUND, 'Booking not found');
  }

  const event = await Event.findById(booking.eventId);
  if (!event) {
    throw new AppError(404, ErrorCodes.EVENT_NOT_FOUND, 'Associated event not found');
  }

  validateCancellationEligibility({
    bookingUserId: booking.userId.toString(),
    requestUserId: userId,
    status: booking.status,
    eventDateTime: event.dateTime,
    now,
  });

  // Atomic conditional status transition guarantees at most one concurrent cancellation succeeds
  const cancelledBooking = await Booking.findOneAndUpdate(
    { _id: bookingId, userId, status: 'confirmed' },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  );

  if (!cancelledBooking) {
    throw new AppError(
      409,
      ErrorCodes.BOOKING_ALREADY_CANCELLED,
      'This booking has already been cancelled'
    );
  }

  let updatedEvent: IEvent | null;
  try {
    updatedEvent = await Event.findByIdAndUpdate(
      booking.eventId,
      { $inc: { seatsAvailable: cancelledBooking.tickets } },
      { returnDocument: 'after' }
    );
  } catch (err) {
    await Booking.updateOne({ _id: bookingId }, { $set: { status: 'confirmed' } });
    throw err;
  }

  return {
    booking: toBookingDTO(cancelledBooking, updatedEvent ?? event),
    seatsAvailable: updatedEvent?.seatsAvailable ?? event.seatsAvailable + cancelledBooking.tickets,
  };
}

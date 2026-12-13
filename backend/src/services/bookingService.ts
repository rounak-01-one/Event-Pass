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

export function calculateTotalPriceCents(ticketPriceCents: number, tickets: number): number {
  if (!Number.isInteger(ticketPriceCents) || ticketPriceCents < 0) {
    throw new Error('ticketPriceCents must be a non-negative integer');
  }
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new Error('tickets must be a positive integer');
  }
  return ticketPriceCents * tickets;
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
  tickets: number
): Promise<{ booking: BookingDTO; seatsAvailable: number }> {
  const now = new Date();

  const updatedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      dateTime: { $gt: now },
      seatsAvailable: { $gte: tickets },
    },
    { $inc: { seatsAvailable: -tickets } },
    { new: true }
  );

  if (!updatedEvent) {
    const existing = await Event.findById(eventId);
    if (!existing) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
    if (existing.dateTime.getTime() <= now.getTime()) {
      throw new AppError(
        409,
        'EVENT_ALREADY_STARTED',
        'Cannot book tickets for an event that has already started'
      );
    }
    throw new AppError(
      409,
      'INSUFFICIENT_SEATS',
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

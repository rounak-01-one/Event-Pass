import mongoose from 'mongoose';
import { ErrorCodes } from '../constants/errorCodes';
import { Event, IEvent } from '../models/Event';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { fromCents, toCents } from '../utils/money';
import {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/eventValidators';

export interface EventDTO {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export function toEventDTO(event: IEvent): EventDTO {
  return {
    id: event._id.toString(),
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: fromCents(event.ticketPriceCents),
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createEvent(input: CreateEventInput): Promise<EventDTO> {
  const existing = await Event.findOne({ eventCode: input.eventCode });
  if (existing) {
    throw new AppError(
      409,
      ErrorCodes.EVENT_CODE_EXISTS,
      'An event with this eventCode already exists'
    );
  }

  try {
    const created = await Event.create({
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPriceCents: toCents(input.ticketPrice),
      seatsAvailable: input.seatsAvailable,
    });
    return toEventDTO(created);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(
        409,
        ErrorCodes.EVENT_CODE_EXISTS,
        'An event with this eventCode already exists'
      );
    }
    throw err;
  }
}

export async function listUpcomingEvents(now: Date = new Date()): Promise<EventDTO[]> {
  const events = await Event.find({ dateTime: { $gt: now } }).sort({ dateTime: 1 });
  return events.map(toEventDTO);
}

export async function searchUpcomingEvents(
  filters: SearchEventsInput,
  now: Date = new Date()
): Promise<EventDTO[]> {
  const query: Record<string, unknown> = {};

  if (filters.name) {
    query.name = { $regex: escapeRegex(filters.name), $options: 'i' };
  }
  if (filters.venue) {
    query.venue = { $regex: escapeRegex(filters.venue), $options: 'i' };
  }
  if (filters.category) {
    query.category = { $regex: `^${escapeRegex(filters.category)}$`, $options: 'i' };
  }

  // Always enforce upcoming events (strictly after current time), intersected with user date range
  const effectiveStart =
    filters.startDate && filters.startDate.getTime() > now.getTime()
      ? filters.startDate
      : now;
  const dateFilter: { $gt?: Date; $gte?: Date; $lte?: Date } =
    filters.startDate && filters.startDate.getTime() > now.getTime()
      ? { $gte: effectiveStart }
      : { $gt: now };

  if (filters.endDate) {
    dateFilter.$lte = filters.endDate;
  }
  query.dateTime = dateFilter;

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const priceFilter: { $gte?: number; $lte?: number } = {};
    if (filters.minPrice !== undefined) {
      priceFilter.$gte = toCents(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      priceFilter.$lte = toCents(filters.maxPrice);
    }
    query.ticketPriceCents = priceFilter;
  }

  const events = await Event.find(query).sort({ dateTime: 1 });
  return events.map(toEventDTO);
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<EventDTO> {
  const existing = await Event.findById(id);
  if (!existing) {
    throw new AppError(404, ErrorCodes.EVENT_NOT_FOUND, 'Event not found');
  }

  if (input.eventCode && input.eventCode !== existing.eventCode) {
    const conflict = await Event.findOne({
      eventCode: input.eventCode,
      _id: { $ne: id },
    });
    if (conflict) {
      throw new AppError(
        409,
        ErrorCodes.EVENT_CODE_EXISTS,
        'An event with this eventCode already exists'
      );
    }
  }

  const updateFields: Partial<IEvent> = {};
  if (input.eventCode !== undefined) updateFields.eventCode = input.eventCode;
  if (input.name !== undefined) updateFields.name = input.name;
  if (input.venue !== undefined) updateFields.venue = input.venue;
  if (input.category !== undefined) updateFields.category = input.category;
  if (input.dateTime !== undefined) updateFields.dateTime = input.dateTime;
  if (input.ticketPrice !== undefined) {
    updateFields.ticketPriceCents = toCents(input.ticketPrice);
  }
  if (input.seatsAvailable !== undefined) {
    updateFields.seatsAvailable = input.seatsAvailable;
  }

  try {
    const updated = await Event.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { returnDocument: 'after', runValidators: true }
    );
    if (!updated) {
      throw new AppError(404, ErrorCodes.EVENT_NOT_FOUND, 'Event not found');
    }
    return toEventDTO(updated);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(
        409,
        ErrorCodes.EVENT_CODE_EXISTS,
        'An event with this eventCode already exists'
      );
    }
    throw err;
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const existing = await Event.findById(id);
  if (!existing) {
    throw new AppError(404, ErrorCodes.EVENT_NOT_FOUND, 'Event not found');
  }

  const BookingModel = mongoose.models.Booking;
  if (BookingModel) {
    const hasBookings = await BookingModel.exists({ eventId: id });
    if (hasBookings) {
      throw new AppError(
        409,
        ErrorCodes.EVENT_HAS_BOOKINGS,
        'Cannot delete an event that has existing bookings'
      );
    }
  }

  await Event.deleteOne({ _id: id });
}

export async function addSeatsToEvent(id: string, seats: number): Promise<EventDTO> {
  const updated = await Event.findByIdAndUpdate(
    id,
    { $inc: { seatsAvailable: seats } },
    { returnDocument: 'after' }
  );
  if (!updated) {
    throw new AppError(404, ErrorCodes.EVENT_NOT_FOUND, 'Event not found');
  }
  return toEventDTO(updated);
}

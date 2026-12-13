import { NextFunction, Request, Response } from 'express';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
} from '../services/eventService';
import {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/eventValidators';

export async function createEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await createEvent(req.body as CreateEventInput);
    res.status(201).json({ success: true, data: { event } });
  } catch (err) {
    next(err);
  }
}

export async function listUpcomingEventsHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const events = await listUpcomingEvents();
    res.status(200).json({ success: true, data: { events } });
  } catch (err) {
    next(err);
  }
}

export async function searchEventsHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filters = res.locals.validatedQuery as SearchEventsInput;
    const events = await searchUpcomingEvents(filters);
    res.status(200).json({ success: true, data: { events } });
  } catch (err) {
    next(err);
  }
}

export async function updateEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await updateEvent(String(req.params.id), req.body as UpdateEventInput);
    res.status(200).json({ success: true, data: { event } });
  } catch (err) {
    next(err);
  }
}

export async function deleteEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteEvent(String(req.params.id));
    res.status(200).json({
      success: true,
      data: { message: 'Event deleted successfully' },
    });
  } catch (err) {
    next(err);
  }
}

export async function addSeatsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { seats } = req.body as AddSeatsInput;
    const event = await addSeatsToEvent(String(req.params.id), seats);
    res.status(200).json({ success: true, data: { event } });
  } catch (err) {
    next(err);
  }
}

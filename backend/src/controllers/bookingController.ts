import { NextFunction, Request, Response } from 'express';
import { bookTickets, cancelBooking, getMyBookings } from '../services/bookingService';
import { BookTicketsInput } from '../validators/bookingValidators';

export async function bookTicketsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { tickets } = req.body as BookTicketsInput;
    const result = await bookTickets(req.user!.id, String(req.params.id), tickets);
    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyBookingsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookings = await getMyBookings(req.user!.id);
    res.status(200).json({
      success: true,
      data: { bookings },
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelBookingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await cancelBooking(req.user!.id, String(req.params.id));
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

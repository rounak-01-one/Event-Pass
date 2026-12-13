import { z } from 'zod';
import { hasAtMostTwoDecimals } from '../utils/money';

const dateTimeSchema = z
  .union([z.string(), z.date()])
  .transform((val) => (val instanceof Date ? val : new Date(val)))
  .refine((d) => !Number.isNaN(d.getTime()), 'Invalid dateTime format');

const ticketPriceSchema = z
  .number({ required_error: 'ticketPrice is required', invalid_type_error: 'ticketPrice must be a number' })
  .min(0, 'ticketPrice cannot be negative')
  .refine(hasAtMostTwoDecimals, 'ticketPrice can have at most 2 decimal places');

export const createEventSchema = z.object({
  eventCode: z
    .string({ required_error: 'eventCode is required' })
    .trim()
    .min(1, 'eventCode is required')
    .max(50, 'eventCode must not exceed 50 characters')
    .transform((v) => v.toUpperCase()),
  name: z
    .string({ required_error: 'name is required' })
    .trim()
    .min(1, 'name is required')
    .max(150, 'name must not exceed 150 characters'),
  venue: z
    .string({ required_error: 'venue is required' })
    .trim()
    .min(1, 'venue is required')
    .max(150, 'venue must not exceed 150 characters'),
  category: z
    .string({ required_error: 'category is required' })
    .trim()
    .min(1, 'category is required')
    .max(60, 'category must not exceed 60 characters'),
  dateTime: dateTimeSchema,
  ticketPrice: ticketPriceSchema,
  seatsAvailable: z
    .number({ required_error: 'seatsAvailable is required', invalid_type_error: 'seatsAvailable must be a number' })
    .int('seatsAvailable must be a whole number')
    .min(0, 'seatsAvailable cannot be negative'),
});

export const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1, 'eventCode cannot be empty')
      .max(50, 'eventCode must not exceed 50 characters')
      .transform((v) => v.toUpperCase())
      .optional(),
    name: z.string().trim().min(1).max(150).optional(),
    venue: z.string().trim().min(1).max(150).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    dateTime: dateTimeSchema.optional(),
    ticketPrice: ticketPriceSchema.optional(),
    seatsAvailable: z
      .number({ invalid_type_error: 'seatsAvailable must be a number' })
      .int('seatsAvailable must be a whole number')
      .min(0, 'seatsAvailable cannot be negative')
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({ required_error: 'seats is required', invalid_type_error: 'seats must be a number' })
    .int('seats must be a whole number')
    .min(1, 'seats must be at least 1'),
});

function parseSearchDate(raw: string, isEndOfDay: boolean): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}${isEndOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z'}`);
  }
  return new Date(raw);
}

const optionalNonNegPrice = z.preprocess(
  (v) => (v === '' || v === undefined ? undefined : Number(v)),
  z
    .number({ invalid_type_error: 'Price filter must be a valid number' })
    .min(0, 'Price filter cannot be negative')
    .refine(hasAtMostTwoDecimals, 'Price filter can have at most 2 decimal places')
    .optional()
);

export const searchEventsSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    startDate: z
      .string()
      .trim()
      .min(1)
      .transform((v) => parseSearchDate(v, false))
      .refine((d) => !Number.isNaN(d.getTime()), 'Invalid startDate')
      .optional(),
    endDate: z
      .string()
      .trim()
      .min(1)
      .transform((v) => parseSearchDate(v, true))
      .refine((d) => !Number.isNaN(d.getTime()), 'Invalid endDate')
      .optional(),
    minPrice: optionalNonNegPrice,
    maxPrice: optionalNonNegPrice,
  })
  .refine(
    (q) => !q.startDate || !q.endDate || q.startDate.getTime() <= q.endDate.getTime(),
    { message: 'startDate must be before or equal to endDate' }
  )
  .refine(
    (q) =>
      q.minPrice === undefined ||
      q.maxPrice === undefined ||
      q.minPrice <= q.maxPrice,
    { message: 'minPrice must be less than or equal to maxPrice' }
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;

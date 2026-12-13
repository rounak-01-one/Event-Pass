import { BookingItem } from '../types/api';
import { apiRequest } from './client';

export function bookTicketsApi(
  token: string,
  eventId: string,
  tickets: number
): Promise<{ booking: BookingItem; seatsAvailable: number }> {
  return apiRequest<{ booking: BookingItem; seatsAvailable: number }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets },
    token,
  });
}

export function getMyBookingsApi(token: string): Promise<{ bookings: BookingItem[] }> {
  return apiRequest<{ bookings: BookingItem[] }>('/bookings/me', { token });
}

export function cancelBookingApi(
  token: string,
  bookingId: string
): Promise<{ booking: BookingItem; seatsAvailable: number }> {
  return apiRequest<{ booking: BookingItem; seatsAvailable: number }>(
    `/bookings/${bookingId}/cancel`,
    {
      method: 'POST',
      token,
    }
  );
}

import { EventItem, EventSearchParams } from '../types/api';
import { apiRequest } from './client';

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export function listUpcomingEventsApi(token: string): Promise<{ events: EventItem[] }> {
  return apiRequest<{ events: EventItem[] }>('/events', { token });
}

export function searchEventsApi(
  token: string,
  params: EventSearchParams
): Promise<{ events: EventItem[] }> {
  const query = new URLSearchParams();
  (Object.keys(params) as Array<keyof EventSearchParams>).forEach((key) => {
    const val = params[key]?.trim();
    if (val) {
      query.set(key, val);
    }
  });
  const qs = query.toString();
  return apiRequest<{ events: EventItem[] }>(qs ? `/events/search?${qs}` : '/events/search', {
    token,
  });
}

export function createEventApi(
  token: string,
  payload: EventMutationPayload
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>('/events', {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateEventApi(
  token: string,
  eventId: string,
  payload: Partial<EventMutationPayload>
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${eventId}`, {
    method: 'PUT',
    body: payload,
    token,
  });
}

export function deleteEventApi(token: string, eventId: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/events/${eventId}`, {
    method: 'DELETE',
    token,
  });
}

export function addSeatsApi(
  token: string,
  eventId: string,
  seats: number
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
    method: 'POST',
    body: { seats },
    token,
  });
}

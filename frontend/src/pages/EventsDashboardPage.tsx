import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { listUpcomingEventsApi, searchEventsApi } from '../api/eventsApi';
import BookingModal from '../components/BookingModal';
import EventCard from '../components/EventCard';
import SearchFilterBar from '../components/SearchFilterBar';
import { useAuth } from '../context/AuthContext';
import { EventItem, EventSearchParams } from '../types/api';

export default function EventsDashboardPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadAllUpcoming = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listUpcomingEventsApi(token);
      setEvents(res.events);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load upcoming events.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAllUpcoming();
  }, [loadAllUpcoming]);

  const handleSearch = async (params: EventSearchParams) => {
    if (!token) return;
    const hasAnyFilter = Object.values(params).some((v) => Boolean(v?.trim()));
    if (!hasAnyFilter) {
      await loadAllUpcoming();
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const res = await searchEventsApi(token, params);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBooked = (eventId: string, newSeatsAvailable: number, ticketsBooked: number) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, seatsAvailable: newSeatsAvailable } : ev
      )
    );
    setSelectedEvent(null);
    setSuccessMessage(
      `Booking confirmed for ${ticketsBooked} ticket${ticketsBooked > 1 ? 's' : ''}!`
    );
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
          <p className="text-sm text-slate-600">
            Browse, filter, and reserve seats for upcoming live experiences.
          </p>
        </div>
      </div>

      <SearchFilterBar onSearch={handleSearch} onReset={loadAllUpcoming} loading={loading} />

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAllUpcoming()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="h-4 w-20 rounded bg-slate-200" />
              <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
              <div className="mt-4 space-y-2">
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-2/3 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No upcoming events found</h2>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing or adjusting your search filters to see more events.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBookClick={(ev) => {
                setSuccessMessage(null);
                setSelectedEvent(ev);
              }}
            />
          ))}
        </div>
      )}

      <BookingModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={handleBooked}
      />
    </main>
  );
}

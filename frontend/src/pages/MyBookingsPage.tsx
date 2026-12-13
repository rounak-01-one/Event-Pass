import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBookingApi, getMyBookingsApi } from '../api/bookingsApi';
import { ApiError } from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { BookingItem } from '../types/api';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

export default function MyBookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getMyBookingsApi(token);
      setBookings(res.bookings);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const isBookingCancellable = (booking: BookingItem): boolean => {
    if (booking.status !== 'confirmed') return false;
    if (!booking.event) return false;
    return !isEventPast(booking.event.dateTime);
  };

  const handleConfirmCancel = async () => {
    if (!token || !bookingToCancel) return;

    setCancelling(true);
    setError(null);
    setActionMessage(null);
    try {
      const res = await cancelBookingApi(token, bookingToCancel.id);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingToCancel.id ? { ...b, status: res.booking.status } : b
        )
      );
      setActionMessage('Booking cancelled and seats restored.');
      setBookingToCancel(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to cancel booking.');
      setBookingToCancel(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <p className="text-sm text-slate-600">
          Review your ticket reservations and cancel eligible upcoming bookings.
        </p>
      </div>

      {actionMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {actionMessage}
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
            onClick={() => void loadBookings()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900">You have no bookings yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore upcoming events and reserve your first tickets.
          </p>
          <Link
            to="/events"
            className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const canCancel = isBookingCancellable(booking);
            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      variant={booking.status === 'confirmed' ? 'confirmed' : 'cancelled'}
                      label={booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                    />
                    {booking.event?.eventCode && (
                      <span className="text-xs font-mono text-slate-500">
                        {booking.event.eventCode}
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event?.name ?? 'Event'}
                  </h2>

                  {booking.event && (
                    <p className="text-sm text-slate-600">
                      {booking.event.venue} · {formatDateTime(booking.event.dateTime)}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm text-slate-700">
                    <span>
                      Tickets: <strong>{booking.tickets}</strong>
                    </span>
                    <span>
                      Total Paid: <strong>{formatCurrency(booking.totalPrice)}</strong>
                    </span>
                    <span className="text-slate-500">
                      Booked on {formatDateTime(booking.bookedAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  {canCancel ? (
                    <button
                      type="button"
                      onClick={() => setBookingToCancel(booking)}
                      className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">
                      {booking.status === 'cancelled' ? 'Cancelled' : 'Cancellation closed'}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(bookingToCancel)}
        title="Cancel this booking?"
        description={
          bookingToCancel
            ? `Are you sure you want to cancel your ${bookingToCancel.tickets} ticket(s) for ${
                bookingToCancel.event?.name ?? 'this event'
              }?`
            : ''
        }
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
        loading={cancelling}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setBookingToCancel(null)}
      />
    </main>
  );
}

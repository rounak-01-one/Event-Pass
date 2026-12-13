import { FormEvent, useEffect, useState } from 'react';
import { bookTicketsApi } from '../api/bookingsApi';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types/api';
import { formatCurrency, formatDateTime } from '../utils/format';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (eventId: string, newSeatsAvailable: number, ticketsBooked: number) => void;
}

export default function BookingModal({ event, onClose, onSuccess }: BookingModalProps) {
  const { token } = useAuth();
  const [ticketsInput, setTicketsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTicketsInput('1');
    setError(null);
  }, [event?.id]);

  if (!event) return null;

  const parsedTickets = Number(ticketsInput);
  const isWholePositive =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.seatsAvailable;
  const estimatedTotal =
    Number.isFinite(parsedTickets) && parsedTickets >= 1
      ? event.ticketPrice * parsedTickets
      : event.ticketPrice;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (parsedTickets > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seats are currently available.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await bookTicketsApi(token, event.id, parsedTickets);
      onSuccess(event.id, res.seatsAvailable, parsedTickets);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to complete booking. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-mono uppercase text-indigo-600">{event.eventCode}</p>
            <h2 id="booking-modal-title" className="mt-1 text-xl font-bold text-slate-900">
              {event.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {event.venue} · {formatDateTime(event.dateTime)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Price per ticket</span>
              <span className="font-semibold text-slate-900">
                {formatCurrency(event.ticketPrice)}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-600">Available seats</span>
              <span className="font-semibold text-slate-900">{event.seatsAvailable}</span>
            </div>
          </div>

          <div>
            <label
              htmlFor="booking-tickets-input"
              className="block text-sm font-medium text-slate-700"
            >
              Number of tickets
            </label>
            <input
              id="booking-tickets-input"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={ticketsInput}
              onChange={(e) => {
                setTicketsInput(e.target.value);
                setError(null);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">Estimated Total</span>
            <span className="text-lg font-bold text-indigo-700">
              {formatCurrency(estimatedTotal)}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !isWholePositive}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

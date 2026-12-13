import { FormEvent, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { createEventApi, EventMutationPayload, updateEventApi } from '../api/eventsApi';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types/api';
import { toLocalDateTimeInputValue } from '../utils/format';

interface AdminEventModalProps {
  open: boolean;
  editingEvent: EventItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function AdminEventModal({
  open,
  editingEvent,
  onClose,
  onSaved,
}: AdminEventModalProps) {
  const { token } = useAuth();
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('Concert');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('0');
  const [seatsAvailable, setSeatsAvailable] = useState('50');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingEvent) {
      setEventCode(editingEvent.eventCode);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setDateTime(toLocalDateTimeInputValue(editingEvent.dateTime));
      setTicketPrice(String(editingEvent.ticketPrice));
      setSeatsAvailable(String(editingEvent.seatsAvailable));
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('Concert');
      setDateTime('');
      setTicketPrice('250');
      setSeatsAvailable('100');
    }
    setError(null);
  }, [open, editingEvent]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!eventCode.trim() || !name.trim() || !venue.trim() || !category.trim() || !dateTime) {
      setError('All event fields are required.');
      return;
    }

    const parsedPrice = Number(ticketPrice);
    const parsedSeats = Number(seatsAvailable);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Ticket price must be a non-negative number.');
      return;
    }
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setError('Seats available must be a whole non-negative number.');
      return;
    }

    const parsedDate = new Date(dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please provide a valid date and time.');
      return;
    }

    const payload: EventMutationPayload = {
      eventCode: eventCode.trim().toUpperCase(),
      name: name.trim(),
      venue: venue.trim(),
      category: category.trim(),
      dateTime: parsedDate.toISOString(),
      ticketPrice: parsedPrice,
      seatsAvailable: parsedSeats,
    };

    setSubmitting(true);
    setError(null);
    try {
      if (editingEvent) {
        await updateEventApi(token, editingEvent.id, payload);
      } else {
        await createEventApi(token, payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-event-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 id="admin-event-modal-title" className="text-xl font-bold text-slate-900">
            {editingEvent ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="evt-code" className="block text-sm font-medium text-slate-700">
                Event Code
              </label>
              <input
                id="evt-code"
                type="text"
                placeholder="EVT-2027"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="evt-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <input
                id="evt-category"
                type="text"
                placeholder="Concert, Conference..."
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="evt-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="evt-name"
              type="text"
              placeholder="Indie Rock Live"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="evt-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="evt-venue"
              type="text"
              placeholder="Mumbai Arena"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="evt-datetime" className="block text-sm font-medium text-slate-700">
              Date & Time
            </label>
            <input
              id="evt-datetime"
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="evt-price" className="block text-sm font-medium text-slate-700">
                Ticket Price
              </label>
              <input
                id="evt-price"
                type="number"
                min="0"
                step="0.01"
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="evt-seats" className="block text-sm font-medium text-slate-700">
                Seats Available
              </label>
              <input
                id="evt-seats"
                type="number"
                min="0"
                step="1"
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3">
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
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : editingEvent ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

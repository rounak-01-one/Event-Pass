import { FormEvent, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { addSeatsApi } from '../api/eventsApi';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types/api';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onAdded: (updatedEvent: EventItem) => void;
}

export default function AddSeatsModal({ event, onClose, onAdded }: AddSeatsModalProps) {
  const { token } = useAuth();
  const [seatsInput, setSeatsInput] = useState('50');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSeatsInput('50');
    setError(null);
  }, [event?.id]);

  if (!event) return null;

  const parsedSeats = Number(seatsInput);
  const isValid = Number.isInteger(parsedSeats) && parsedSeats >= 1;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!isValid) {
      setError('Seats to add must be a positive whole number.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await addSeatsApi(token, event.id, parsedSeats);
      onAdded(res.event);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add seats.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
          Add Seats — {event.name}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Current available seats: <span className="font-semibold">{event.seatsAvailable}</span>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="add-seats-input" className="block text-sm font-medium text-slate-700">
              Seats to add
            </label>
            <input
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                setError(null);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {isValid && (
              <p className="mt-1 text-xs text-slate-500">
                New total will be {event.seatsAvailable + parsedSeats} seats.
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3">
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
              disabled={submitting || !isValid}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

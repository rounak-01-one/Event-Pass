import { EventItem } from '../types/api';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';
import StatusBadge from './StatusBadge';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export default function EventCard({ event, onBookClick }: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const started = isEventPast(event.dateTime);
  const disabled = soldOut || started;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <StatusBadge variant="category" label={event.category} />
          <span className="text-xs font-mono text-slate-500">{event.eventCode}</span>
        </div>

        <h2 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h2>

        <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Venue</dt>
            <dd className="font-medium text-slate-800 text-right">{event.venue}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Date & Time</dt>
            <dd className="font-medium text-slate-800 text-right">
              {formatDateTime(event.dateTime)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Ticket Price</dt>
            <dd className="font-semibold text-slate-900">{formatCurrency(event.ticketPrice)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          {started ? (
            <StatusBadge variant="started" label="Event Started" />
          ) : soldOut ? (
            <StatusBadge variant="soldout" label="Sold Out" />
          ) : (
            <StatusBadge variant="available" label={`${event.seatsAvailable} seats left`} />
          )}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBookClick(event)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
        >
          {started ? 'Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
        </button>
      </div>
    </article>
  );
}

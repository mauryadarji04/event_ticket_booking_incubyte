import { availability, dateParts, formatPrice, type Availability } from '../lib/format';
import type { EventItem } from '../lib/types';
import { Button } from './ui';

const BADGES: Record<Availability, { text: string; className: string } | null> = {
  started: { text: 'Started', className: 'bg-line text-muted' },
  'sold-out': { text: 'Sold out', className: 'bg-coral-soft text-coral' },
  low: { text: 'Almost gone', className: 'bg-amber-soft text-amber' },
  available: null,
};

interface Props {
  event: EventItem;
  isAdmin: boolean;
  /** Injectable clock keeps the card deterministic under test. */
  now?: number;
  onBook: (e: EventItem) => void;
  onWaitlist?: (e: EventItem) => void;
  onEdit: (e: EventItem) => void;
  onAddSeats: (e: EventItem) => void;
  onDelete: (e: EventItem) => void;
}

/** One event, drawn as a ticket: details on the left, a date stub on the right of the tear line. */
export function TicketCard({ event, isAdmin, now, onBook, onWaitlist, onEdit, onAddSeats, onDelete }: Props) {
  const status = availability(event, now);
  const badge = BADGES[status];
  const { month, day, time } = dateParts(event.dateTime);
  const canBook = status === 'available' || status === 'low';
  const showWaitlist = status === 'sold-out' && !!onWaitlist;
  const bookLabel = status === 'sold-out' ? 'Sold out' : status === 'started' ? 'Event started' : 'Book tickets';

  return (
    <article className="ticket-wrap rise" aria-label={event.name}>
      <div className="ticket grid grid-cols-[1fr_var(--stub)]">
        <div className="flex min-w-0 flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold capitalize text-brand">{event.category}</span>
            {badge && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.text}</span>}
            <span className="text-xs text-muted">{event.code}</span>
          </div>

          <div>
            <h3 className="text-xl font-semibold leading-tight">{event.name}</h3>
            <p className="mt-1 text-sm text-muted">{event.venue}</p>
          </div>

          <p className="text-sm text-muted">
            <span className="font-semibold text-ink">{formatPrice(event.price)}</span> per ticket
            {event.seatsAvailable > 0 && status !== 'started' && <> · {event.seatsAvailable} left</>}
          </p>

          <div className="mt-auto flex flex-wrap gap-2 pt-1">
            {showWaitlist ? (
              <Button variant="secondary" onClick={() => onWaitlist(event)}>
                Join waitlist
              </Button>
            ) : (
              <Button onClick={() => onBook(event)} disabled={!canBook}>
                {bookLabel}
              </Button>
            )}
            {isAdmin && (
              <>
                <Button variant="secondary" onClick={() => onEdit(event)} aria-label={`Edit ${event.name}`}>Edit</Button>
                <Button variant="secondary" onClick={() => onAddSeats(event)} aria-label={`Add seats to ${event.name}`}>Add seats</Button>
                <Button variant="danger" onClick={() => onDelete(event)} aria-label={`Delete ${event.name}`}>Delete</Button>
              </>
            )}
          </div>
        </div>

        <div className="tear flex flex-col items-center justify-center bg-brand-soft/50 px-2 text-center">
          <span className="text-sm font-semibold text-brand">{month}</span>
          <span className="font-display text-4xl font-bold leading-none">{day}</span>
          <span className="mt-1 text-xs text-muted">{time}</span>
        </div>
      </div>
    </article>
  );
}

import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import type { EventItem } from '../lib/types';
import { Button, ErrorNote, Field, Input, Modal } from './ui';

/** Returns an error message for a ticket count, or null when it is acceptable. */
export function validateTickets(value: string, seatsAvailable: number): string | null {
  const n = Number(value);
  if (value.trim() === '' || !Number.isInteger(n) || n < 1) return 'Enter a whole number of at least 1.';
  if (n > seatsAvailable) return `Only ${seatsAvailable} seat${seatsAvailable === 1 ? '' : 's'} left.`;
  return null;
}

export function BookDialog({ event, onClose, onBooked }: { event: EventItem; onClose: () => void; onBooked: () => void }) {
  const [tickets, setTickets] = useState('1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const clientError = validateTickets(tickets, event.seatsAvailable);
  const total = clientError ? 0 : Number(tickets) * event.price;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (clientError) return setError(clientError);
    setBusy(true);
    setError('');
    try {
      await api.book(event.id, Number(tickets));
      onBooked();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
      setBusy(false);
    }
  }

  return (
    <Modal title={`Book ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-muted">{event.venue} · {formatDateTime(event.dateTime)}</p>
        <Field label="Number of tickets" hint={`${formatPrice(event.price)} each · ${event.seatsAvailable} available`}>
          <Input type="number" inputMode="numeric" min={1} max={event.seatsAvailable} value={tickets} onChange={(e) => setTickets(e.target.value)} autoFocus />
        </Field>
        <div className="flex items-baseline justify-between rounded-lg bg-brand-soft px-4 py-3">
          <span className="text-sm font-medium">Total</span>
          <span className="font-display text-2xl font-semibold">{formatPrice(total)}</span>
        </div>
        <ErrorNote>{error || (tickets !== '1' && clientError) || ''}</ErrorNote>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy || !!clientError}>{busy ? 'Booking…' : 'Confirm booking'}</Button>
        </div>
      </form>
    </Modal>
  );
}

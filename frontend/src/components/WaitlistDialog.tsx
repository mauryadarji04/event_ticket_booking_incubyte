import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import type { EventItem } from '../lib/types';
import { Button, ErrorNote, Field, Input, Modal } from './ui';

export function WaitlistDialog({
  event,
  onClose,
  onJoined,
}: {
  event: EventItem;
  onClose: () => void;
  onJoined: (position?: number) => void;
}) {
  const [tickets, setTickets] = useState('1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const n = Number(tickets);
  const clientError = tickets.trim() === '' || !Number.isInteger(n) || n < 1 ? 'Enter a whole number of at least 1.' : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (clientError) return setError(clientError);
    setBusy(true);
    setError('');
    try {
      const booking = await api.joinWaitlist(event.id, n);
      onJoined(booking.waitlistPosition);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join waitlist.');
      setBusy(false);
    }
  }

  return (
    <Modal title={`Waitlist: ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-muted">
          {event.venue} · {formatDateTime(event.dateTime)}
        </p>
        <p className="rounded-lg bg-amber-soft px-3 py-2 text-sm text-amber">
          This event is currently sold out. You will be promoted automatically in order if seats become available.
        </p>
        <Field label="Tickets needed" hint={`${formatPrice(event.price)} each when promoted`}>
          <Input type="number" inputMode="numeric" min={1} value={tickets} onChange={(e) => setTickets(e.target.value)} autoFocus />
        </Field>
        <ErrorNote>{error || (tickets !== '1' && clientError) || ''}</ErrorNote>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy || !!clientError}>{busy ? 'Joining…' : 'Join waitlist'}</Button>
        </div>
      </form>
    </Modal>
  );
}

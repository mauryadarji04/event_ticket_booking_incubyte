import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { EventItem } from '../lib/types';
import { Button, ErrorNote, Field, Input, Modal } from './ui';

export function AddSeatsDialog({ event, onClose, onSaved }: { event: EventItem; onClose: () => void; onSaved: (msg: string) => void }) {
  const [seats, setSeats] = useState('10');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(seats);
    if (!Number.isInteger(n) || n < 1) return setError('Enter a whole number of at least 1.');
    setBusy(true);
    try {
      const updated = await api.addSeats(event.id, n);
      onSaved(`Added ${n} seats. ${updated.seatsAvailable} now available`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add seats.');
      setBusy(false);
    }
  }

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Seats to add" hint={`${event.seatsAvailable} available now`}>
          <Input type="number" min={1} value={seats} onChange={(e) => setSeats(e.target.value)} autoFocus />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add seats'}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Generic confirm step for destructive actions (delete event, cancel booking). */
export function ConfirmDialog({
  title, message, confirmLabel, onConfirm, onClose,
}: { title: string; message: string; confirmLabel: string; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-4 text-sm text-muted">{message}</p>
      <ErrorNote>{error}</ErrorNote>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Keep it</Button>
        <Button variant="danger" onClick={run} disabled={busy}>{busy ? 'Working…' : confirmLabel}</Button>
      </div>
    </Modal>
  );
}

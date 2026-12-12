import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { fromLocalInput, toLocalInput } from '../lib/format';
import { CATEGORIES, type EventItem } from '../lib/types';
import { Button, ErrorNote, Field, Input, Modal, Select } from './ui';

/** Create (no `event`) or edit (with `event`) an event. Admin only. */
export function EventFormDialog({ event, onClose, onSaved }: { event?: EventItem; onClose: () => void; onSaved: (msg: string) => void }) {
  const [form, setForm] = useState({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? CATEGORIES[0],
    dateTime: event ? toLocalInput(event.dateTime) : '',
    price: String(event?.price ?? ''),
    seatsAvailable: String(event?.seatsAvailable ?? ''),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.dateTime) return setError('Choose a date and time.');
    const payload = {
      code: form.code, name: form.name, venue: form.venue, category: form.category,
      dateTime: fromLocalInput(form.dateTime),
      price: Number(form.price),
      seatsAvailable: Number(form.seatsAvailable),
    };
    setBusy(true);
    setError('');
    try {
      if (event) await api.updateEvent(event.id, payload);
      else await api.createEvent(payload);
      onSaved(event ? 'Event updated' : 'Event added');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the event.');
      setBusy(false);
    }
  }

  return (
    <Modal title={event ? `Edit ${event.name}` : 'Add an event'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label="Event code" hint="Must be unique"><Input required value={form.code} onChange={set('code')} /></Field>
        <Field label="Category">
          <Select value={form.category} onChange={set('category')}>
            {[...new Set([...CATEGORIES, form.category])].map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
          </Select>
        </Field>
        <div className="col-span-2"><Field label="Name"><Input required value={form.name} onChange={set('name')} /></Field></div>
        <div className="col-span-2"><Field label="Venue"><Input required value={form.venue} onChange={set('venue')} /></Field></div>
        <div className="col-span-2"><Field label="Date and time"><Input required type="datetime-local" value={form.dateTime} onChange={set('dateTime')} /></Field></div>
        <Field label="Ticket price (USD)"><Input required type="number" min={0} step="0.01" value={form.price} onChange={set('price')} /></Field>
        <Field label="Seats available"><Input required type="number" min={0} step={1} value={form.seatsAvailable} onChange={set('seatsAvailable')} /></Field>
        <div className="col-span-2 space-y-3">
          <ErrorNote>{error}</ErrorNote>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : event ? 'Save changes' : 'Add event'}</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { BookDialog } from '../components/BookDialog';
import { EventFormDialog } from '../components/EventFormDialog';
import { FilterBar } from '../components/FilterBar';
import { AddSeatsDialog, ConfirmDialog } from '../components/SmallDialogs';
import { TicketCard } from '../components/TicketCard';
import { Button, ErrorNote } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { hasActiveFilters } from '../lib/format';
import { useToast } from '../lib/toast';
import { EMPTY_FILTERS, type EventItem, type SearchFilters } from '../lib/types';

type Dialog =
  | { kind: 'book'; event: EventItem }
  | { kind: 'form'; event?: EventItem }
  | { kind: 'seats'; event: EventItem }
  | { kind: 'delete'; event: EventItem }
  | null;

export function EventsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [refresh, setRefresh] = useState(0);

  // Debounced fetch: typing in the search box should not fire a request per keystroke.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      api.listEvents(filters)
        .then((list) => { if (!cancelled) { setEvents(list); setError(''); } })
        .catch((err) => { if (!cancelled) setError(err.message); });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [filters, refresh]);

  const reload = useCallback(() => setRefresh((n) => n + 1), []);
  const close = () => setDialog(null);
  const done = (msg: string) => { close(); toast('success', msg); reload(); };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold sm:text-5xl">Upcoming events</h1>
          <p className="mt-2 max-w-prose text-muted">Pick an event, choose how many tickets you need, and you're booked.</p>
        </div>
        {isAdmin && <Button onClick={() => setDialog({ kind: 'form' })}>Add event</Button>}
      </div>

      <FilterBar filters={filters} onChange={setFilters} />
      <ErrorNote>{error}</ErrorNote>

      {events === null && !error && <p className="py-12 text-center text-muted" role="status">Loading events…</p>}

      {events?.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-line py-16 text-center">
          <p className="font-display text-xl font-semibold">{hasActiveFilters(filters) ? 'No events match those filters' : 'No upcoming events yet'}</p>
          <p className="mt-1 text-sm text-muted">
            {hasActiveFilters(filters) ? 'Try widening the dates or price range.' : isAdmin ? 'Add the first event to get started.' : 'Check back soon.'}
          </p>
          {hasActiveFilters(filters) && <Button className="mt-4" variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</Button>}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {events?.map((e) => (
          <TicketCard
            key={e.id}
            event={e}
            isAdmin={isAdmin}
            onBook={(ev) => setDialog({ kind: 'book', event: ev })}
            onEdit={(ev) => setDialog({ kind: 'form', event: ev })}
            onAddSeats={(ev) => setDialog({ kind: 'seats', event: ev })}
            onDelete={(ev) => setDialog({ kind: 'delete', event: ev })}
          />
        ))}
      </div>

      {dialog?.kind === 'book' && <BookDialog event={dialog.event} onClose={close} onBooked={() => done('Tickets booked. See them in My bookings')} />}
      {dialog?.kind === 'form' && <EventFormDialog event={dialog.event} onClose={close} onSaved={done} />}
      {dialog?.kind === 'seats' && <AddSeatsDialog event={dialog.event} onClose={close} onSaved={done} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title={`Delete ${dialog.event.name}?`}
          message="This removes the event for everyone. Events with confirmed bookings can't be deleted until those bookings are cancelled."
          confirmLabel="Delete event"
          onClose={close}
          onConfirm={async () => { await api.deleteEvent(dialog.event.id); done('Event deleted'); }}
        />
      )}
    </main>
  );
}

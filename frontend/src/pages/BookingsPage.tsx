import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/SmallDialogs';
import { Button, ErrorNote } from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import { useToast } from '../lib/toast';
import type { BookingItem } from '../lib/types';

export function BookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<BookingItem[] | null>(null);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState<BookingItem | null>(null);

  const load = useCallback(() => {
    api.myBookings().then(setBookings).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <h1 className="text-4xl font-bold sm:text-5xl">My bookings</h1>
      <ErrorNote>{error}</ErrorNote>
      {bookings === null && !error && <p className="py-12 text-center text-muted" role="status">Loading your bookings…</p>}

      {bookings?.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-line py-16 text-center">
          <p className="font-display text-xl font-semibold">You haven't booked anything yet</p>
          <Link to="/" className="mt-3 inline-block font-semibold text-brand underline-offset-4 hover:underline">Browse upcoming events</Link>
        </div>
      )}

      <ul className="space-y-4">
        {bookings?.map((b) => (
          <li key={b.id} className="rise rounded-2xl bg-card p-5 ring-1 ring-line">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-semibold">{b.event.name}</h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${b.status === 'confirmed' ? 'bg-mint-soft text-mint' : 'bg-line text-muted'}`}>
                    {b.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{b.event.venue} · {formatDateTime(b.event.dateTime)}</p>
              </div>
              <p className="font-display text-2xl font-semibold">{formatPrice(b.totalPrice)}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line pt-4">
              <p className="text-sm text-muted">
                {b.tickets} ticket{b.tickets === 1 ? '' : 's'} · booked {formatDateTime(b.bookedAt)}
              </p>
              {b.cancellable && <Button variant="danger" onClick={() => setCancelling(b)} aria-label={`Cancel booking for ${b.event.name}`}>Cancel booking</Button>}
            </div>
          </li>
        ))}
      </ul>

      {cancelling && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`Your ${cancelling.tickets} ticket${cancelling.tickets === 1 ? '' : 's'} for ${cancelling.event.name} will be released.`}
          confirmLabel="Cancel booking"
          onClose={() => setCancelling(null)}
          onConfirm={async () => {
            await api.cancelBooking(cancelling.id);
            setCancelling(null);
            toast('success', 'Booking cancelled');
            load();
          }}
        />
      )}
    </main>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/SmallDialogs';
import { TicketQrDialog } from '../components/TicketQrDialog';
import { Button, ErrorNote } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDateTime, formatPrice } from '../lib/format';
import { useToast } from '../lib/toast';
import type { BookingItem, BookingStatus } from '../lib/types';

function statusBadge(b: BookingItem): { label: string; className: string } {
  const map: Record<BookingStatus, { label: string; className: string }> = {
    confirmed: { label: 'Confirmed', className: 'bg-mint-soft text-mint' },
    waitlisted: {
      label: b.waitlistPosition ? `Waitlisted (#${b.waitlistPosition})` : 'Waitlisted',
      className: 'bg-amber-soft text-amber',
    },
    cancelled: { label: 'Cancelled', className: 'bg-line text-muted' },
  };
  return map[b.status];
}

export function BookingsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [bookings, setBookings] = useState<BookingItem[] | null>(null);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState<BookingItem | null>(null);
  const [viewingTicket, setViewingTicket] = useState<BookingItem | null>(null);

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
        {bookings?.map((b) => {
          const badge = statusBadge(b);
          return (
            <li key={b.id} className="rise rounded-2xl bg-card p-5 ring-1 ring-line">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold">{b.event.name}</h2>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{b.event.venue} · {formatDateTime(b.event.dateTime)}</p>
                </div>
                <p className="font-display text-2xl font-semibold">
                  {b.status === 'waitlisted' ? 'Pending' : formatPrice(b.totalPrice)}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line pt-4">
                <p className="text-sm text-muted">
                  {b.tickets} ticket{b.tickets === 1 ? '' : 's'} · {b.status === 'waitlisted' ? 'waitlisted' : 'booked'} {formatDateTime(b.bookedAt)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {b.status === 'confirmed' && (
                    <Button variant="secondary" onClick={() => setViewingTicket(b)} aria-label={`Download ticket for ${b.event.name}`}>
                      Download ticket
                    </Button>
                  )}
                  {b.cancellable && (
                    <Button variant="danger" onClick={() => setCancelling(b)} aria-label={`Cancel booking for ${b.event.name}`}>
                      {b.status === 'waitlisted' ? 'Leave waitlist' : 'Cancel booking'}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {viewingTicket && (
        <TicketQrDialog
          booking={viewingTicket}
          holderName={user?.name ?? 'Guest'}
          onClose={() => setViewingTicket(null)}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          title={cancelling.status === 'waitlisted' ? 'Leave this waitlist?' : 'Cancel this booking?'}
          message={
            cancelling.status === 'waitlisted'
              ? `Your waitlist request for ${cancelling.tickets} ticket${cancelling.tickets === 1 ? '' : 's'} to ${cancelling.event.name} will be removed.`
              : `Your ${cancelling.tickets} ticket${cancelling.tickets === 1 ? '' : 's'} for ${cancelling.event.name} will be released.`
          }
          confirmLabel={cancelling.status === 'waitlisted' ? 'Leave waitlist' : 'Cancel booking'}
          onClose={() => setCancelling(null)}
          onConfirm={async () => {
            await api.cancelBooking(cancelling.id);
            setCancelling(null);
            toast('success', cancelling.status === 'waitlisted' ? 'Removed from waitlist' : 'Booking cancelled');
            load();
          }}
        />
      )}
    </main>
  );
}

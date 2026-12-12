import { useEffect, useState } from 'react';
import { ErrorNote } from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import type { EventStats } from '../lib/types';

export function AdminDashboardPage() {
  const [stats, setStats] = useState<EventStats[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.dashboard().then(setStats).catch((err) => setError(err.message));
  }, []);

  const totalRevenue = stats?.reduce((sum, s) => sum + s.totalRevenue, 0) ?? 0;
  const totalSold = stats?.reduce((sum, s) => sum + s.totalTicketsSold, 0) ?? 0;
  const totalSeats = stats?.reduce((sum, s) => sum + s.totalSeats, 0) ?? 0;
  const avgOccupancy = totalSeats > 0 ? Math.round((totalSold / totalSeats) * 100) : 0;

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-4xl font-bold sm:text-5xl">Sales dashboard</h1>
        <p className="mt-2 max-w-prose text-muted">Live revenue, tickets sold, and seat occupancy across every event.</p>
      </div>

      <ErrorNote>{error}</ErrorNote>

      {stats === null && !error && <p className="py-12 text-center text-muted" role="status">Loading sales stats…</p>}

      {stats && (
        <>
          <section aria-label="Summary metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
              <p className="text-sm text-muted">Total revenue</p>
              <p className="mt-1 font-display text-3xl font-bold text-brand">{formatPrice(totalRevenue)}</p>
            </div>
            <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
              <p className="text-sm text-muted">Tickets sold</p>
              <p className="mt-1 font-display text-3xl font-bold">{totalSold}</p>
            </div>
            <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
              <p className="text-sm text-muted">Overall occupancy</p>
              <p className="mt-1 font-display text-3xl font-bold text-mint">{avgOccupancy}%</p>
            </div>
            <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
              <p className="text-sm text-muted">Events tracked</p>
              <p className="mt-1 font-display text-3xl font-bold">{stats.length}</p>
            </div>
          </section>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="sales-table-caption"
            className="table-wrapper rounded-2xl bg-card ring-1 ring-line"
          >
            <table className="text-left text-sm">
              <caption id="sales-table-caption" className="sr-only">Per-event ticket sales, revenue, and occupancy</caption>
              <thead className="border-b border-line bg-brand-soft text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Event</th>
                  <th scope="col" className="px-4 py-3">Venue</th>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3 text-right">Sold</th>
                  <th scope="col" className="px-4 py-3 text-right">Remaining</th>
                  <th scope="col" className="px-4 py-3 text-right">Revenue</th>
                  <th scope="col" className="px-4 py-3">Occupancy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {stats.map((row) => (
                  <tr key={row.eventId} className="hover:bg-brand-soft/30">
                    <th scope="row" className="px-4 py-3 font-semibold text-ink">{row.eventName}</th>
                    <td data-label="Venue" className="px-4 py-3 text-muted">{row.venue}</td>
                    <td data-label="Date" className="px-4 py-3 text-muted whitespace-nowrap">{formatDateTime(row.dateTime)}</td>
                    <td data-label="Sold" className="px-4 py-3 text-right font-medium">{row.totalTicketsSold}</td>
                    <td data-label="Remaining" className="px-4 py-3 text-right text-muted">{row.seatsAvailable}</td>
                    <td data-label="Revenue" className="px-4 py-3 text-right font-semibold">{formatPrice(row.totalRevenue)}</td>
                    <td data-label="Occupancy" className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-line" aria-hidden="true">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${row.occupancyPct}%` }} />
                        </div>
                        <span className="font-medium tabular-nums">{row.occupancyPct}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}

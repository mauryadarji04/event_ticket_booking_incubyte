import type { EventItem, SearchFilters, SortBy, SortDir } from './types';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatPrice = (n: number) => money.format(n);

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });

export const dateParts = (iso: string) => {
  const d = new Date(iso);
  return {
    month: d.toLocaleString('en-US', { month: 'short' }),
    day: d.getDate(),
    time: d.toLocaleString('en-US', { hour: 'numeric', minute: '2-digit' }),
  };
};

/** Has the event already started? `now` is injectable for tests. */
export const hasStarted = (iso: string, now: number = Date.now()) => new Date(iso).getTime() <= now;

export type Availability = 'started' | 'sold-out' | 'low' | 'available';

/** Drives both the badge on a ticket and whether its Book button is enabled. */
export function availability(e: Pick<EventItem, 'dateTime' | 'seatsAvailable'>, now: number = Date.now()): Availability {
  if (hasStarted(e.dateTime, now)) return 'started';
  if (e.seatsAvailable === 0) return 'sold-out';
  if (e.seatsAvailable <= 10) return 'low';
  return 'available';
}

/** ISO string -> value for <input type="datetime-local"> in the viewer's timezone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value from <input type="datetime-local"> -> UTC ISO string for the API. */
export const fromLocalInput = (local: string) => new Date(local).toISOString();

export interface ListOptions {
  page?: number;
  limit?: number;
  sortBy?: SortBy;
  sortDir?: SortDir;
}

/** Converts the filter form and optional pagination/sort into API query params, dropping empty values. */
export function filtersToQuery(f: SearchFilters, opts?: ListOptions): URLSearchParams {
  const q = new URLSearchParams();
  (['name', 'venue', 'category', 'minPrice', 'maxPrice'] as const).forEach((k) => {
    if (f[k].trim()) q.set(k, f[k].trim());
  });
  if (f.from) q.set('from', new Date(f.from + 'T00:00:00').toISOString());
  if (f.to) q.set('to', new Date(f.to + 'T23:59:59.999').toISOString());
  if (opts?.page !== undefined) q.set('page', String(opts.page));
  if (opts?.limit !== undefined) q.set('limit', String(opts.limit));
  if (opts?.sortBy) q.set('sortBy', opts.sortBy);
  if (opts?.sortDir) q.set('sortDir', opts.sortDir);
  return q;
}

export const hasActiveFilters = (f: SearchFilters) => Object.values(f).some((v) => v.trim() !== '');

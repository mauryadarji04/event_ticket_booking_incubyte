import { EMPTY_FILTERS, type BookingItem, type EventInput, type EventItem, type EventPage, type EventStats, type SearchFilters, type User } from './types';
import { filtersToQuery, hasActiveFilters, type ListOptions } from './format';

const TOKEN_KEY = 'booking.token';
const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t: string) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* storage unavailable */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ } },
};

/** Error carrying the API's human-readable message and HTTP status. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized: () => void = () => {};
/** The auth context registers a callback so an expired token logs the user out everywhere. */
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`${API_BASE}/api${path}`, {
    method: init.method ?? 'GET',
    headers: {
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data.error ?? 'Something went wrong. Please try again.');
  }
  return data as T;
}

export const api = {
  register: (name: string, email: string, password: string) =>
    request<{ user: User }>('/auth/register', { method: 'POST', body: { name, email, password } }),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } }),
  me: () => request<{ user: User }>('/auth/me'),

  listEvents: (filters?: SearchFilters, opts?: ListOptions) => {
    const active = filters && hasActiveFilters(filters);
    const q = filtersToQuery(filters ?? EMPTY_FILTERS, opts);
    const qs = q.toString();
    const base = active ? '/events/search' : '/events';
    return request<EventPage>(qs ? `${base}?${qs}` : base);
  },
  createEvent: (e: EventInput) => request<EventItem>('/events', { method: 'POST', body: e }),
  updateEvent: (id: number, e: Partial<EventInput>) => request<EventItem>(`/events/${id}`, { method: 'PUT', body: e }),
  deleteEvent: (id: number) => request<void>(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id: number, seats: number) => request<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: { seats } }),

  book: (id: number, tickets: number) => request<{ id: number }>(`/events/${id}/book`, { method: 'POST', body: { tickets } }),
  joinWaitlist: (id: number, tickets: number) =>
    request<BookingItem>(`/events/${id}/waitlist`, { method: 'POST', body: { tickets } }),
  myBookings: () => request<BookingItem[]>('/bookings/me'),
  cancelBooking: (id: number) => request<{ id: number }>(`/bookings/${id}/cancel`, { method: 'POST' }),

  dashboard: () => request<EventStats[]>('/admin/dashboard'),
};

export type Role = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export type EventInput = Omit<EventItem, 'id'>;

export interface BookingItem {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  cancellable: boolean;
  event: Pick<EventItem, 'id' | 'code' | 'name' | 'venue' | 'category' | 'dateTime'>;
}

export interface SearchFilters {
  name: string;
  venue: string;
  category: string;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_FILTERS: SearchFilters = {
  name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '',
};

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

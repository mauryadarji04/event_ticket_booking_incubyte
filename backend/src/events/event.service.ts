import { z } from 'zod';
import { conflict, notFound } from '../errors';
import type { Event, EventFilters, EventRepository, NewEvent } from './event.repository';

/** ISO-8601 date-time string, normalised to UTC so string comparison orders correctly. */
const isoDateTime = z
  .string()
  .refine((s) => !Number.isNaN(new Date(s).getTime()), 'Must be a valid date-time')
  .transform((s) => new Date(s).toISOString());

export const eventSchema = z.object({
  code: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.string().trim().min(1, 'Category is required'),
  dateTime: isoDateTime,
  price: z.number().min(0, 'Price cannot be negative'),
  seatsAvailable: z.number().int('Seats must be a whole number').min(0, 'Seats cannot be negative'),
});

export const eventUpdateSchema = eventSchema.partial();

const optionalNumber = (label: string) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v === '') return undefined;
      const n = Number(v);
      if (Number.isNaN(n)) {
        ctx.addIssue({ code: 'custom', message: `${label} must be a number` });
        return z.NEVER;
      }
      return n;
    });

const optionalDate = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return undefined;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Date filters must be valid date-times' });
      return z.NEVER;
    }
    return d.toISOString();
  });

export const searchSchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  from: optionalDate,
  to: optionalDate,
  minPrice: optionalNumber('minPrice'),
  maxPrice: optionalNumber('maxPrice'),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ error: 'Seats must be a whole number of at least 1' })
    .int('Seats must be a whole number of at least 1')
    .min(1, 'Seats must be a whole number of at least 1'),
});

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly now: () => Date,
  ) {}

  create(input: NewEvent): Event {
    this.assertCodeFree(input.code);
    return this.events.create(input);
  }

  listUpcoming(): Event[] {
    return this.events.searchUpcoming(this.now().toISOString());
  }

  search(filters: EventFilters): Event[] {
    return this.events.searchUpcoming(this.now().toISOString(), filters);
  }

  update(id: number, changes: Partial<NewEvent>): Event {
    const existing = this.get(id);
    if (changes.code !== undefined) this.assertCodeFree(changes.code, id);
    return this.events.update(id, { ...stripId(existing), ...changes });
  }

  delete(id: number): void {
    this.get(id);
    // Deleting would silently erase customers' bookings, so make the admin cancel/resolve them first.
    if (this.events.hasConfirmedBookings(id)) {
      throw conflict('Cannot delete an event that still has confirmed bookings');
    }
    this.events.delete(id);
  }

  addSeats(id: number, seats: number): Event {
    const existing = this.get(id);
    return this.events.update(id, { ...stripId(existing), seatsAvailable: existing.seatsAvailable + seats });
  }

  get(id: number): Event {
    const event = this.events.findById(id);
    if (!event) throw notFound('Event not found');
    return event;
  }

  private assertCodeFree(code: string, ignoreId?: number) {
    const clash = this.events.findByCode(code);
    if (clash && clash.id !== ignoreId) throw conflict(`An event with code "${code}" already exists`);
  }
}

const stripId = ({ id: _id, ...rest }: Event): NewEvent => rest;

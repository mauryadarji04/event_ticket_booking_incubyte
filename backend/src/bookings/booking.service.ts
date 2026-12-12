import { z } from 'zod';
import { hasStarted, type Clock } from '../clock';
import { badRequest, conflict, forbidden, notFound } from '../errors';
import type { EventRepository } from '../events/event.repository';
import { positiveInt } from '../validate';
import type { Booking, BookingRepository, BookingWithEvent, EventStats } from './booking.repository';

export const bookSchema = z.object({
  tickets: positiveInt('Tickets'),
});

export const joinWaitlistSchema = z.object({
  tickets: positiveInt('Tickets'),
});

export type BookingView = BookingWithEvent & { cancellable: boolean; waitlistPosition?: number };

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly now: Clock,
  ) {}

  book(userId: number, eventId: number, tickets: number): Booking {
    return this.bookings.inTransaction(() => {
      const event = this.events.findById(eventId);
      if (!event) throw notFound('Event not found');
      if (hasStarted(event.dateTime, this.now)) throw badRequest('This event has already started');
      if (event.seatsAvailable === 0) throw badRequest('This event is sold out: no seats available');
      if (tickets > event.seatsAvailable) {
        throw badRequest(`Only ${event.seatsAvailable} seat(s) available`);
      }
      // Guarded decrement protects against overselling even under concurrency.
      if (!this.bookings.takeSeats(eventId, tickets)) throw badRequest('Not enough seats available');

      return this.bookings.create({
        userId,
        eventId,
        tickets,
        totalPrice: event.price * tickets, // price is snapshotted at booking time
        bookedAt: this.now().toISOString(),
        status: 'confirmed',
      });
    });
  }

  joinWaitlist(userId: number, eventId: number, tickets: number): Booking {
    const event = this.events.findById(eventId);
    if (!event) throw notFound('Event not found');
    if (hasStarted(event.dateTime, this.now)) throw badRequest('This event has already started');
    if (event.seatsAvailable > 0) throw badRequest('Seats are available — book directly instead of joining the waitlist');

    const position = this.bookings.countWaitlisted(eventId) + 1;
    return this.bookings.createWaitlisted({
      userId,
      eventId,
      tickets,
      bookedAt: this.now().toISOString(),
      position,
    });
  }

  listForUser(userId: number): BookingView[] {
    return this.bookings.findByUser(userId).map((b) => ({
      ...b,
      cancellable: (b.status === 'confirmed' || b.status === 'waitlisted') && !hasStarted(b.event.dateTime, this.now),
    }));
  }

  cancel(userId: number, bookingId: number): Booking {
    return this.bookings.inTransaction(() => {
      const booking = this.bookings.findById(bookingId);
      if (!booking) throw notFound('Booking not found');
      if (booking.userId !== userId) throw forbidden('You can only cancel your own bookings');
      if (booking.status === 'cancelled') throw conflict('This booking is already cancelled');

      const event = this.events.findById(booking.eventId)!;
      if (booking.status === 'confirmed' && hasStarted(event.dateTime, this.now)) {
        throw badRequest('Cannot cancel: the event has already started');
      }

      if (booking.status === 'confirmed') {
        this.bookings.returnSeats(booking.eventId, booking.tickets);
        this.bookings.promoteWaitlist(booking.eventId, event.price);
      }

      return this.bookings.markCancelled(bookingId);
    });
  }

  dashboard(): EventStats[] {
    return this.bookings.eventStats();
  }
}

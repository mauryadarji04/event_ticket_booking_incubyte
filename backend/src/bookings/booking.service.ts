import { z } from 'zod';
import { badRequest, conflict, forbidden, notFound } from '../errors';
import type { EventRepository } from '../events/event.repository';
import type { Booking, BookingRepository, BookingWithEvent } from './booking.repository';

export const bookSchema = z.object({
  tickets: z
    .number({ error: 'Tickets must be a whole number of at least 1' })
    .int('Tickets must be a whole number of at least 1')
    .min(1, 'Tickets must be a whole number of at least 1'),
});

export type BookingView = BookingWithEvent & { cancellable: boolean };

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly now: () => Date,
  ) {}

  book(userId: number, eventId: number, tickets: number): Booking {
    return this.bookings.inTransaction(() => {
      const event = this.events.findById(eventId);
      if (!event) throw notFound('Event not found');
      if (this.hasStarted(event.dateTime)) throw badRequest('This event has already started');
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

  listForUser(userId: number): BookingView[] {
    return this.bookings.findByUser(userId).map((b) => ({
      ...b,
      cancellable: b.status === 'confirmed' && !this.hasStarted(b.event.dateTime),
    }));
  }

  cancel(userId: number, bookingId: number): Booking {
    return this.bookings.inTransaction(() => {
      const booking = this.bookings.findById(bookingId);
      if (!booking) throw notFound('Booking not found');
      if (booking.userId !== userId) throw forbidden('You can only cancel your own bookings');
      if (booking.status === 'cancelled') throw conflict('This booking is already cancelled');

      const event = this.events.findById(booking.eventId)!;
      if (this.hasStarted(event.dateTime)) throw badRequest('Cannot cancel: the event has already started');

      this.bookings.returnSeats(booking.eventId, booking.tickets);
      return this.bookings.markCancelled(bookingId);
    });
  }

  private hasStarted(dateTime: string): boolean {
    return new Date(dateTime).getTime() <= this.now().getTime();
  }
}

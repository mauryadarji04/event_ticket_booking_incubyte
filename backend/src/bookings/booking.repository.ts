import type { Db } from '../db';

export type BookingStatus = 'confirmed' | 'cancelled' | 'waitlisted';

export interface Booking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}

export interface BookingWithEvent extends Booking {
  event: { id: number; code: string; name: string; venue: string; category: string; dateTime: string };
}

export interface EventStats {
  eventId: number;
  eventName: string;
  venue: string;
  dateTime: string;
  totalTicketsSold: number;
  totalRevenue: number;
  seatsAvailable: number;
  totalSeats: number;
  occupancyPct: number;
}

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
  waitlist_position?: number;
}

const toBooking = (r: BookingRow): Booking => ({
  id: r.id,
  userId: r.user_id,
  eventId: r.event_id,
  tickets: r.tickets,
  totalPrice: r.total_price,
  bookedAt: r.booked_at,
  status: r.status,
  ...(r.waitlist_position !== undefined && r.waitlist_position !== null ? { waitlistPosition: r.waitlist_position } : {}),
}) as Booking & { waitlistPosition?: number };

export class BookingRepository {
  constructor(private readonly db: Db) {}

  /** Runs `fn` atomically: either every statement inside it applies or none do. */
  inTransaction<T>(fn: () => T): T {
    return this.db.transaction(fn)();
  }

  findById(id: number): Booking | undefined {
    const row = this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as BookingRow | undefined;
    return row && toBooking(row);
  }

  create(b: Omit<Booking, 'id'>): Booking {
    const info = this.db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
         VALUES (@userId, @eventId, @tickets, @totalPrice, @bookedAt, @status)`,
      )
      .run(b);
    return this.findById(Number(info.lastInsertRowid))!;
  }

  markCancelled(id: number): Booking {
    this.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
    return this.findById(id)!;
  }

  /**
   * Takes seats from an event only if enough remain. Returns false when the
   * guard fails, so two concurrent bookings can never oversell.
   */
  takeSeats(eventId: number, tickets: number): boolean {
    const info = this.db
      .prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?')
      .run(tickets, eventId, tickets);
    return info.changes === 1;
  }

  returnSeats(eventId: number, tickets: number): void {
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(tickets, eventId);
  }

  findByUser(userId: number): BookingWithEvent[] {
    const rows = this.db
      .prepare(
        `SELECT b.*, e.code AS e_code, e.name AS e_name, e.venue AS e_venue,
                e.category AS e_category, e.date_time AS e_date_time
         FROM bookings b JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`,
      )
      .all(userId) as (BookingRow & Record<string, string>)[];
    return rows.map((r) => ({
      ...toBooking(r),
      event: {
        id: r.event_id,
        code: r.e_code,
        name: r.e_name,
        venue: r.e_venue,
        category: r.e_category,
        dateTime: r.e_date_time,
      },
    }));
  }

  /** Returns the next waitlisted booking for an event (lowest position), or undefined. */
  nextWaitlisted(eventId: number): (Booking & { waitlistPosition: number }) | undefined {
    const row = this.db
      .prepare("SELECT * FROM bookings WHERE event_id = ? AND status = 'waitlisted' ORDER BY waitlist_position ASC LIMIT 1")
      .get(eventId) as BookingRow | undefined;
    return row ? (toBooking(row) as Booking & { waitlistPosition: number }) : undefined;
  }

  promoteWaitlisted(bookingId: number, price: number): Booking {
    this.db
      .prepare("UPDATE bookings SET status = 'confirmed', total_price = ?, waitlist_position = NULL WHERE id = ?")
      .run(price, bookingId);
    return this.findById(bookingId)!;
  }

  /** Auto-promotes waitlisted bookings in FIFO order while available seats cover each request. */
  promoteWaitlist(eventId: number, price: number): number {
    let promoted = 0;
    let next = this.nextWaitlisted(eventId);
    while (next) {
      if (!this.takeSeats(eventId, next.tickets)) break;
      this.promoteWaitlisted(next.id, price * next.tickets);
      promoted += 1;
      next = this.nextWaitlisted(eventId);
    }
    return promoted;
  }

  createWaitlisted(b: Omit<Booking, 'id' | 'status' | 'totalPrice'> & { position: number }): Booking {
    const info = this.db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status, waitlist_position)
         VALUES (@userId, @eventId, @tickets, 0, @bookedAt, 'waitlisted', @position)`,
      )
      .run(b);
    return this.findById(Number(info.lastInsertRowid))!;
  }

  countWaitlisted(eventId: number): number {
    const row = this.db
      .prepare("SELECT COUNT(*) as n FROM bookings WHERE event_id = ? AND status = 'waitlisted'")
      .get(eventId) as { n: number };
    return row.n;
  }

  /** Admin dashboard: per-event sales stats. */
  eventStats(): EventStats[] {
    const rows = this.db
      .prepare(
        `SELECT e.id AS event_id, e.name AS event_name, e.venue, e.date_time,
                e.seats_available,
                COALESCE(SUM(CASE WHEN b.status = 'confirmed' THEN b.tickets ELSE 0 END), 0) AS total_tickets_sold,
                COALESCE(SUM(CASE WHEN b.status = 'confirmed' THEN b.total_price ELSE 0 END), 0) AS total_revenue,
                COALESCE(SUM(CASE WHEN b.status = 'confirmed' THEN b.tickets ELSE 0 END), 0) + e.seats_available AS total_seats
         FROM events e
         LEFT JOIN bookings b ON b.event_id = e.id
         GROUP BY e.id
         ORDER BY e.date_time ASC`,
      )
      .all() as Array<{
        event_id: number; event_name: string; venue: string; date_time: string;
        seats_available: number; total_tickets_sold: number; total_revenue: number; total_seats: number;
      }>;
    return rows.map((r) => ({
      eventId: r.event_id,
      eventName: r.event_name,
      venue: r.venue,
      dateTime: r.date_time,
      totalTicketsSold: r.total_tickets_sold,
      totalRevenue: r.total_revenue,
      seatsAvailable: r.seats_available,
      totalSeats: r.total_seats,
      occupancyPct: r.total_seats > 0 ? Math.round((r.total_tickets_sold / r.total_seats) * 100) : 0,
    }));
  }
}

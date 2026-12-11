import type { Db } from '../db';

export type BookingStatus = 'confirmed' | 'cancelled';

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

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

const toBooking = (r: BookingRow): Booking => ({
  id: r.id,
  userId: r.user_id,
  eventId: r.event_id,
  tickets: r.tickets,
  totalPrice: r.total_price,
  bookedAt: r.booked_at,
  status: r.status,
});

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
}

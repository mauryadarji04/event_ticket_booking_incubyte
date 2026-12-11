import type { Db } from '../db';

export interface Event {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export type NewEvent = Omit<Event, 'id'>;

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

interface EventRow {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  price: number;
  seats_available: number;
}

const toEvent = (r: EventRow): Event => ({
  id: r.id,
  code: r.code,
  name: r.name,
  venue: r.venue,
  category: r.category,
  dateTime: r.date_time,
  price: r.price,
  seatsAvailable: r.seats_available,
});

/** Escapes LIKE wildcards so user input is matched literally. */
const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export class EventRepository {
  constructor(private readonly db: Db) {}

  findById(id: number): Event | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow | undefined;
    return row && toEvent(row);
  }

  findByCode(code: string): Event | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE code = ?').get(code) as EventRow | undefined;
    return row && toEvent(row);
  }

  create(e: NewEvent): Event {
    const info = this.db
      .prepare(
        `INSERT INTO events (code, name, venue, category, date_time, price, seats_available)
         VALUES (@code, @name, @venue, @category, @dateTime, @price, @seatsAvailable)`,
      )
      .run(e);
    return this.findById(Number(info.lastInsertRowid))!;
  }

  update(id: number, e: NewEvent): Event {
    this.db
      .prepare(
        `UPDATE events SET code=@code, name=@name, venue=@venue, category=@category,
         date_time=@dateTime, price=@price, seats_available=@seatsAvailable WHERE id=@id`,
      )
      .run({ ...e, id });
    return this.findById(id)!;
  }

  hasConfirmedBookings(id: number): boolean {
    return !!this.db.prepare("SELECT 1 FROM bookings WHERE event_id = ? AND status = 'confirmed' LIMIT 1").get(id);
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
  }

  /** Upcoming events (date_time > `now`) matching every supplied filter, soonest first. */
  searchUpcoming(now: string, f: EventFilters = {}): Event[] {
    const where = ['date_time > @now'];
    const params: Record<string, unknown> = { now };
    if (f.name) { where.push("name LIKE @name ESCAPE '\\'"); params.name = like(f.name); }
    if (f.venue) { where.push("venue LIKE @venue ESCAPE '\\'"); params.venue = like(f.venue); }
    if (f.category) { where.push('category = @category COLLATE NOCASE'); params.category = f.category; }
    if (f.from) { where.push('date_time >= @from'); params.from = f.from; }
    if (f.to) { where.push('date_time <= @to'); params.to = f.to; }
    if (f.minPrice !== undefined) { where.push('price >= @minPrice'); params.minPrice = f.minPrice; }
    if (f.maxPrice !== undefined) { where.push('price <= @maxPrice'); params.maxPrice = f.maxPrice; }
    const rows = this.db
      .prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY date_time ASC, id ASC`)
      .all(params) as EventRow[];
    return rows.map(toEvent);
  }
}

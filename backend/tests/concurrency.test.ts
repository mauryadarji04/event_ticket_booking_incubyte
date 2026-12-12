import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { adminToken, buildTestApp, createEvent, userToken } from './helpers';

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('concurrent booking', () => {
  it('never oversells: only as many bookings succeed as there are seats', async () => {
    const SEATS = 5;
    const CONCURRENT = 20;

    const { app, db } = buildTestApp();
    const admin = await adminToken(app);
    const { body: event } = await createEvent(app, admin, { seatsAvailable: SEATS });

    // Create CONCURRENT distinct users and fire all booking requests simultaneously.
    const tokens = await Promise.all(
      Array.from({ length: CONCURRENT }, (_, i) =>
        userToken(app, `user${i}@example.com`),
      ),
    );

    const results = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set(auth(token))
          .send({ tickets: 1 }),
      ),
    );

    const succeeded = results.filter((r) => r.status === 201).length;
    const failed = results.filter((r) => r.status === 400).length;

    expect(succeeded).toBe(SEATS);
    expect(failed).toBe(CONCURRENT - SEATS);

    // Seats in the DB must be exactly 0 — never negative.
    const row = db
      .prepare('SELECT seats_available FROM events WHERE id = ?')
      .get(event.id) as { seats_available: number };
    expect(row.seats_available).toBe(0);
  }, 15000);

  it('never oversells when multiple tickets are requested per booking', async () => {
    const SEATS = 6;
    const { app, db } = buildTestApp();
    const admin = await adminToken(app);
    const { body: event } = await createEvent(app, admin, { seatsAvailable: SEATS });

    // 4 users each try to book 3 tickets — only 2 can succeed (6 / 3 = 2).
    const tokens = await Promise.all(
      Array.from({ length: 4 }, (_, i) => userToken(app, `bulk${i}@example.com`)),
    );

    const results = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set(auth(token))
          .send({ tickets: 3 }),
      ),
    );

    const succeeded = results.filter((r) => r.status === 201).length;
    expect(succeeded).toBe(2);

    const row = db
      .prepare('SELECT seats_available FROM events WHERE id = ?')
      .get(event.id) as { seats_available: number };
    expect(row.seats_available).toBe(0);
  }, 15000);
});

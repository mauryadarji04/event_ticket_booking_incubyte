import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { adminToken, buildTestApp, createEvent, NOW, userToken } from './helpers';

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

async function setup(eventOverrides: Record<string, unknown> = {}) {
  const clock = { now: new Date(NOW) };
  const { app, db } = buildTestApp(() => clock.now);
  const admin = await adminToken(app);
  const user = await userToken(app);
  const { body: event } = await createEvent(app, admin, eventOverrides);
  const book = (token: string, tickets: unknown, id = event.id) =>
    request(app).post(`/api/events/${id}/book`).set(auth(token)).send({ tickets });
  const seats = () =>
    (db.prepare('SELECT seats_available s FROM events WHERE id = ?').get(event.id) as { s: number }).s;
  return { app, db, clock, admin, user, event, book, seats };
}

describe('POST /api/events/:id/book', () => {
  it('books tickets, stores a full record and reduces seats', async () => {
    const { user, book, seats, event } = await setup({ price: 50, seatsAvailable: 10 });
    const res = await book(user, 3);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventId: event.id,
      tickets: 3,
      totalPrice: 150,
      status: 'confirmed',
      bookedAt: NOW.toISOString(),
    });
    expect(res.body.id).toBeTypeOf('number');
    expect(res.body.userId).toBeTypeOf('number');
    expect(seats()).toBe(7);
  });

  it('allows booking exactly the remaining seats, leaving the event sold out', async () => {
    const { user, book, seats } = await setup({ seatsAvailable: 4 });
    expect((await book(user, 4)).status).toBe(201);
    expect(seats()).toBe(0);
    const again = await book(user, 1);
    expect(again.status).toBe(400);
    expect(again.body.error).toMatch(/sold out|seats/i);
  });

  it.each([
    ['zero', 0],
    ['negative', -2],
    ['fractional', 1.5],
    ['a string', '2'],
    ['null', null],
  ])('rejects %s tickets with 400 and leaves seats unchanged', async (_l, value) => {
    const { user, book, seats } = await setup({ seatsAvailable: 10 });
    const res = await book(user, value);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
    expect(seats()).toBe(10);
  });

  it('rejects a missing tickets field with 400', async () => {
    const { app, user, event } = await setup();
    const res = await request(app).post(`/api/events/${event.id}/book`).set(auth(user)).send({});
    expect(res.status).toBe(400);
  });

  it('rejects more tickets than seats available and leaves seats unchanged', async () => {
    const { user, book, seats } = await setup({ seatsAvailable: 5 });
    const res = await book(user, 6);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/5/);
    expect(seats()).toBe(5);
  });

  it('rejects booking an event whose date has passed', async () => {
    const { user, book, seats, clock } = await setup({ dateTime: '2030-02-01T19:00:00.000Z' });
    clock.now = new Date('2030-02-01T19:00:00.000Z'); // exactly at start counts as started
    const res = await book(user, 1);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already (started|passed)/i);
    expect(seats()).toBe(100);
  });

  it('returns 404 for an unknown event', async () => {
    const { user, book } = await setup();
    expect((await book(user, 1, 9999)).status).toBe(404);
  });

  it('requires authentication', async () => {
    const { app, event } = await setup();
    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it('keeps the price at the time of booking when the event price later changes', async () => {
    const { app, admin, user, book, event } = await setup({ price: 50 });
    await book(user, 2);
    await request(app).put(`/api/events/${event.id}`).set(auth(admin)).send({ price: 500 });
    const mine = await request(app).get('/api/bookings/me').set(auth(user));
    expect(mine.body[0].totalPrice).toBe(100);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats', async () => {
    const { app, admin, event, seats } = await setup({ seatsAvailable: 10 });
    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(auth(admin)).send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(60);
    expect(seats()).toBe(60);
  });

  it('lets a sold-out event be booked again after seats are added', async () => {
    const { app, admin, user, event, book } = await setup({ seatsAvailable: 1 });
    await book(user, 1);
    await request(app).post(`/api/events/${event.id}/add-seats`).set(auth(admin)).send({ seats: 2 });
    expect((await book(user, 2)).status).toBe(201);
  });

  it('forbids a normal user', async () => {
    const { app, user, event } = await setup();
    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(auth(user)).send({ seats: 5 });
    expect(res.status).toBe(403);
  });

  it.each([[0], [-5], [2.5], ['10']])('rejects invalid seats value %s with 400', async (value) => {
    const { app, admin, event } = await setup();
    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(auth(admin)).send({ seats: value });
    expect(res.status).toBe(400);
  });

  it('returns 404 for an unknown event', async () => {
    const { app, admin } = await setup();
    const res = await request(app).post('/api/events/9999/add-seats').set(auth(admin)).send({ seats: 5 });
    expect(res.status).toBe(404);
  });
});

describe('GET /api/bookings/me', () => {
  it('lists only the caller\'s bookings, newest first, with event details', async () => {
    const { app, user, book, clock, event } = await setup();
    const other = await userToken(app, 'other@example.com');
    await book(user, 1);
    clock.now = new Date('2030-01-02T00:00:00.000Z');
    await book(user, 2);
    await book(other, 4);

    const res = await request(app).get('/api/bookings/me').set(auth(user));
    expect(res.status).toBe(200);
    expect(res.body.map((b: { tickets: number }) => b.tickets)).toEqual([2, 1]);
    expect(res.body[0].event).toMatchObject({ id: event.id, name: 'Rock Night', venue: 'City Arena' });
  });

  it('flags confirmed future bookings as cancellable', async () => {
    const { app, user, book, clock } = await setup();
    await book(user, 1);
    let res = await request(app).get('/api/bookings/me').set(auth(user));
    expect(res.body[0].cancellable).toBe(true);

    clock.now = new Date('2030-03-01T00:00:00.000Z'); // after the event started
    res = await request(app).get('/api/bookings/me').set(auth(user));
    expect(res.body[0].cancellable).toBe(false);
  });

  it('returns an empty list when the user has no bookings', async () => {
    const { app, user } = await setup();
    const res = await request(app).get('/api/bookings/me').set(auth(user));
    expect(res.body).toEqual([]);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels the booking and returns its tickets to the seats available', async () => {
    const { app, user, book, seats } = await setup({ seatsAvailable: 10 });
    const { body: booking } = await book(user, 4);
    expect(seats()).toBe(6);

    const res = await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth(user));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: booking.id, status: 'cancelled' });
    expect(seats()).toBe(10);
  });

  it('cannot be cancelled twice, and seats are not returned twice', async () => {
    const { app, user, book, seats } = await setup({ seatsAvailable: 10 });
    const { body: booking } = await book(user, 4);
    await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth(user));
    const res = await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth(user));
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already cancelled/i);
    expect(seats()).toBe(10);
  });

  it('only lets the user who made the booking cancel it (even an admin cannot)', async () => {
    const { app, admin, user, book, seats } = await setup({ seatsAvailable: 10 });
    const other = await userToken(app, 'other@example.com');
    const { body: booking } = await book(user, 2);

    for (const token of [other, admin]) {
      const res = await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth(token));
      expect(res.status).toBe(403);
    }
    expect(seats()).toBe(8);
  });

  it('cannot cancel once the event has started', async () => {
    const { app, user, book, clock, seats } = await setup({ seatsAvailable: 10 });
    const { body: booking } = await book(user, 2);
    clock.now = new Date('2030-02-01T19:00:00.000Z');
    const res = await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth(user));
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started/i);
    expect(seats()).toBe(8);
  });

  it('returns 404 for an unknown booking', async () => {
    const { app, user } = await setup();
    const res = await request(app).post('/api/bookings/9999/cancel').set(auth(user));
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/events/:id with bookings', () => {
  it('refuses to delete an event that still has confirmed bookings', async () => {
    const { app, admin, user, book, event } = await setup();
    await book(user, 1);
    const res = await request(app).delete(`/api/events/${event.id}`).set(auth(admin));
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/booking/i);
  });

  it('allows deleting once every booking is cancelled', async () => {
    const { app, admin, user, book, event } = await setup();
    const { body: booking } = await book(user, 1);
    await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth(user));
    const res = await request(app).delete(`/api/events/${event.id}`).set(auth(admin));
    expect(res.status).toBe(204);
  });
});

describe('Waitlist & auto-promotion', () => {
  it('lets a user join the waitlist for a sold-out event in FIFO order', async () => {
    const { app, event } = await setup({ seatsAvailable: 0 });
    const u1 = await userToken(app, 'w1@example.com');
    const u2 = await userToken(app, 'w2@example.com');

    const r1 = await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(u1)).send({ tickets: 2 });
    const r2 = await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(u2)).send({ tickets: 1 });

    expect(r1.status).toBe(201);
    expect(r1.body).toMatchObject({ status: 'waitlisted', tickets: 2, waitlistPosition: 1 });
    expect(r2.status).toBe(201);
    expect(r2.body).toMatchObject({ status: 'waitlisted', tickets: 1, waitlistPosition: 2 });
  });

  it('rejects joining waitlist when seats are still available or event has started', async () => {
    const { app, user, event, clock } = await setup({ seatsAvailable: 3 });
    const avail = await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(user)).send({ tickets: 1 });
    expect(avail.status).toBe(400);

    clock.now = new Date('2030-02-01T19:00:00.000Z');
    const started = await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(user)).send({ tickets: 1 });
    expect(started.status).toBe(400);
  });

  it('auto-promotes waitlisted bookings FIFO when a confirmed booking is cancelled', async () => {
    const { app, user, book, seats, event } = await setup({ seatsAvailable: 2, price: 40 });
    const { body: confirmed } = await book(user, 2);
    expect(seats()).toBe(0);

    const w1 = await userToken(app, 'w1@example.com');
    const w2 = await userToken(app, 'w2@example.com');
    await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(w1)).send({ tickets: 1 });
    await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(w2)).send({ tickets: 1 });

    const cancel = await request(app).post(`/api/bookings/${confirmed.id}/cancel`).set(auth(user));
    expect(cancel.status).toBe(200);
    expect(seats()).toBe(0);

    const w1Bookings = await request(app).get('/api/bookings/me').set(auth(w1));
    const w2Bookings = await request(app).get('/api/bookings/me').set(auth(w2));
    expect(w1Bookings.body[0]).toMatchObject({ status: 'confirmed', totalPrice: 40, tickets: 1 });
    expect(w2Bookings.body[0]).toMatchObject({ status: 'confirmed', totalPrice: 40, tickets: 1 });
  });

  it('auto-promotes waitlisted bookings when an admin adds seats', async () => {
    const { app, admin, seats, event } = await setup({ seatsAvailable: 0, price: 50 });
    const w1 = await userToken(app, 'w1@example.com');
    const w2 = await userToken(app, 'w2@example.com');
    await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(w1)).send({ tickets: 2 });
    await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(w2)).send({ tickets: 3 });

    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(auth(admin)).send({ seats: 4 });
    expect(res.status).toBe(200);
    // w1 (2 tickets) promoted; w2 needs 3 tickets and only 2 remain so stays waitlisted.
    expect(res.body.seatsAvailable).toBe(2);
    expect(seats()).toBe(2);

    const w1Bookings = await request(app).get('/api/bookings/me').set(auth(w1));
    const w2Bookings = await request(app).get('/api/bookings/me').set(auth(w2));
    expect(w1Bookings.body[0]).toMatchObject({ status: 'confirmed', totalPrice: 100 });
    expect(w2Bookings.body[0]).toMatchObject({ status: 'waitlisted', waitlistPosition: 2 });
  });

  it('cancels a waitlisted booking without modifying seat count', async () => {
    const { app, user, event, seats } = await setup({ seatsAvailable: 0 });
    const { body: wait } = await request(app).post(`/api/events/${event.id}/waitlist`).set(auth(user)).send({ tickets: 2 });
    const res = await request(app).post(`/api/bookings/${wait.id}/cancel`).set(auth(user));
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');
    expect(seats()).toBe(0);
  });
});

describe('GET /api/admin/dashboard', () => {
  it('returns revenue, tickets sold and occupancy per event for admins', async () => {
    const { app, admin, user, book, event } = await setup({ price: 50, seatsAvailable: 10 });
    const { body: b1 } = await book(user, 3);
    const { body: b2 } = await book(user, 2);
    await request(app).post(`/api/bookings/${b2.id}/cancel`).set(auth(user));
    expect(b1.status).toBe('confirmed');

    const res = await request(app).get('/api/admin/dashboard').set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      expect.objectContaining({
        eventId: event.id,
        eventName: 'Rock Night',
        totalTicketsSold: 3,
        totalRevenue: 150,
        seatsAvailable: 7,
        totalSeats: 10,
        occupancyPct: 30,
      }),
    ]);
  });

  it('forbids normal users with 403', async () => {
    const { app, user } = await setup();
    const res = await request(app).get('/api/admin/dashboard').set(auth(user));
    expect(res.status).toBe(403);
  });
});

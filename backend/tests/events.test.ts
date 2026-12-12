import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { adminToken, buildTestApp, createEvent, eventPayload, userToken } from './helpers';

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const { app } = buildTestApp();
    const res = await createEvent(app, await adminToken(app));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject(eventPayload());
    expect(res.body.id).toBeTypeOf('number');
  });

  it('forbids a normal user (403)', async () => {
    const { app } = buildTestApp();
    const res = await createEvent(app, await userToken(app));
    expect(res.status).toBe(403);
  });

  it('rejects a duplicate event code with 409, ignoring case', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    await createEvent(app, token, { code: 'ABC-1' });
    const res = await createEvent(app, token, { code: 'abc-1', name: 'Other' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/code/i);
  });

  it.each([
    ['missing name', { name: '' }],
    ['missing code', { code: '' }],
    ['negative price', { price: -1 }],
    ['fractional seats', { seatsAvailable: 2.5 }],
    ['negative seats', { seatsAvailable: -3 }],
    ['invalid date', { dateTime: 'not-a-date' }],
  ])('rejects %s with 400', async (_label, override) => {
    const { app } = buildTestApp();
    const res = await createEvent(app, await adminToken(app), override);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });
});

describe('GET /api/events', () => {
  it('lists upcoming events soonest first and hides past ones', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    await createEvent(app, token, { code: 'LATE', dateTime: '2030-06-01T10:00:00.000Z' });
    await createEvent(app, token, { code: 'SOON', dateTime: '2030-02-01T10:00:00.000Z' });
    await createEvent(app, token, { code: 'PAST', dateTime: '2029-01-01T10:00:00.000Z' });

    const res = await request(app).get('/api/events').set(auth(await userToken(app)));
    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATE']);
    expect(res.body).toMatchObject({ total: 2, page: 1, limit: 20, totalPages: 1 });
  });

  it('paginates and sorts upcoming events', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    await createEvent(app, token, { code: 'E1', name: 'Zebra Gala', price: 30, dateTime: '2030-02-01T10:00:00.000Z' });
    await createEvent(app, token, { code: 'E2', name: 'Alpha Fest', price: 90, dateTime: '2030-03-01T10:00:00.000Z' });
    await createEvent(app, token, { code: 'E3', name: 'Mid Show', price: 60, dateTime: '2030-04-01T10:00:00.000Z' });

    const user = await userToken(app);
    const p1 = await request(app).get('/api/events?page=1&limit=2&sortBy=price&sortDir=desc').set(auth(user));
    expect(p1.status).toBe(200);
    expect(p1.body.events.map((e: { code: string }) => e.code)).toEqual(['E2', 'E3']);
    expect(p1.body).toMatchObject({ total: 3, page: 1, limit: 2, totalPages: 2 });

    const p2 = await request(app).get('/api/events?page=2&limit=2&sortBy=price&sortDir=desc').set(auth(user));
    expect(p2.body.events.map((e: { code: string }) => e.code)).toEqual(['E1']);

    const byName = await request(app).get('/api/events?sortBy=name&sortDir=asc').set(auth(user));
    expect(byName.body.events.map((e: { code: string }) => e.code)).toEqual(['E2', 'E3', 'E1']);
  });
});

describe('GET /api/events/search', () => {
  async function seeded() {
    const { app } = buildTestApp();
    const admin = await adminToken(app);
    await createEvent(app, admin, { code: 'A', name: 'Rock Night', venue: 'City Arena', category: 'concert', price: 50, dateTime: '2030-02-01T19:00:00.000Z' });
    await createEvent(app, admin, { code: 'B', name: 'Tech Summit', venue: 'Expo Hall', category: 'conference', price: 200, dateTime: '2030-03-10T09:00:00.000Z' });
    await createEvent(app, admin, { code: 'C', name: 'Derby Day', venue: 'City Stadium', category: 'sports', price: 20, dateTime: '2030-04-20T15:00:00.000Z' });
    return { app, token: await userToken(app) };
  }
  const codes = (r: { body: { events: { code: string }[] } }) => r.body.events.map((e) => e.code);

  it('searches by name (partial, case-insensitive)', async () => {
    const { app, token } = await seeded();
    const res = await request(app).get('/api/events/search?name=rock').set(auth(token));
    expect(codes(res)).toEqual(['A']);
  });

  it('searches by venue (partial)', async () => {
    const { app, token } = await seeded();
    const res = await request(app).get('/api/events/search?venue=city').set(auth(token));
    expect(codes(res)).toEqual(['A', 'C']);
  });

  it('filters by category', async () => {
    const { app, token } = await seeded();
    const res = await request(app).get('/api/events/search?category=Sports').set(auth(token));
    expect(codes(res)).toEqual(['C']);
  });

  it('filters by date range (inclusive)', async () => {
    const { app, token } = await seeded();
    const res = await request(app)
      .get('/api/events/search?from=2030-03-01T00:00:00.000Z&to=2030-04-30T00:00:00.000Z')
      .set(auth(token));
    expect(codes(res)).toEqual(['B', 'C']);
  });

  it('filters by price range (inclusive)', async () => {
    const { app, token } = await seeded();
    const res = await request(app).get('/api/events/search?minPrice=20&maxPrice=50').set(auth(token));
    expect(codes(res)).toEqual(['A', 'C']);
  });

  it('combines filters with AND', async () => {
    const { app, token } = await seeded();
    const res = await request(app).get('/api/events/search?venue=city&maxPrice=30').set(auth(token));
    expect(codes(res)).toEqual(['C']);
  });

  it('returns all upcoming events when no filters are given', async () => {
    const { app, token } = await seeded();
    const res = await request(app).get('/api/events/search').set(auth(token));
    expect(codes(res)).toEqual(['A', 'B', 'C']);
  });

  it('rejects an invalid filter value with 400', async () => {
    const { app, token } = await seeded();
    const res = await request(app).get('/api/events/search?minPrice=abc').set(auth(token));
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update event details', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    const { body: ev } = await createEvent(app, token);
    const res = await request(app).put(`/api/events/${ev.id}`).set(auth(token)).send({ name: 'Renamed', price: 75 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: ev.id, name: 'Renamed', price: 75, venue: 'City Arena' });
  });

  it('forbids a normal user', async () => {
    const { app } = buildTestApp();
    const { body: ev } = await createEvent(app, await adminToken(app));
    const res = await request(app).put(`/api/events/${ev.id}`).set(auth(await userToken(app))).send({ name: 'x' });
    expect(res.status).toBe(403);
  });

  it('rejects changing the code to one used by another event (409)', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    await createEvent(app, token, { code: 'ONE' });
    const { body: two } = await createEvent(app, token, { code: 'TWO' });
    const res = await request(app).put(`/api/events/${two.id}`).set(auth(token)).send({ code: 'one' });
    expect(res.status).toBe(409);
  });

  it('allows keeping the event\'s own code', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    const { body: ev } = await createEvent(app, token, { code: 'KEEP' });
    const res = await request(app).put(`/api/events/${ev.id}`).set(auth(token)).send({ code: 'KEEP', name: 'New' });
    expect(res.status).toBe(200);
  });

  it('returns 404 for an unknown event', async () => {
    const { app } = buildTestApp();
    const res = await request(app).put('/api/events/999').set(auth(await adminToken(app))).send({ name: 'x' });
    expect(res.status).toBe(404);
  });

  it('rejects invalid values with 400', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    const { body: ev } = await createEvent(app, token);
    const res = await request(app).put(`/api/events/${ev.id}`).set(auth(token)).send({ price: -5 });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    const { body: ev } = await createEvent(app, token);
    const res = await request(app).delete(`/api/events/${ev.id}`).set(auth(token));
    expect(res.status).toBe(204);
    const list = await request(app).get('/api/events').set(auth(token));
    expect(list.body.events).toHaveLength(0);
  });

  it('forbids a normal user', async () => {
    const { app } = buildTestApp();
    const { body: ev } = await createEvent(app, await adminToken(app));
    const res = await request(app).delete(`/api/events/${ev.id}`).set(auth(await userToken(app)));
    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown event', async () => {
    const { app } = buildTestApp();
    const res = await request(app).delete('/api/events/999').set(auth(await adminToken(app)));
    expect(res.status).toBe(404);
  });
});

import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { adminToken, buildTestApp, createEvent } from './helpers';

describe('app-level behaviour', () => {
  it('exposes an unauthenticated health check', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(401); // everything under /api except auth/health needs a token first
    const token = await adminToken(app);
    const authed = await request(app).get('/api/nope').set('Authorization', `Bearer ${token}`);
    expect(authed.status).toBe(404);
    expect(authed.body.error).toBeTruthy();
  });

  it('returns 400 for a malformed JSON body', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{ not json');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/json/i);
  });

  it('treats a non-numeric event id as not found', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    const res = await request(app).put('/api/events/abc').set('Authorization', `Bearer ${token}`).send({ name: 'x' });
    expect(res.status).toBe(404);
  });

  it('rejects an invalid date filter in search', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    await createEvent(app, token);
    const res = await request(app).get('/api/events/search?from=yesterday-ish').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('treats % and _ in search text literally', async () => {
    const { app } = buildTestApp();
    const token = await adminToken(app);
    await createEvent(app, token, { name: 'Plain Event' });
    const res = await request(app).get('/api/events/search?name=%25').set('Authorization', `Bearer ${token}`);
    expect(res.body.events).toEqual([]);
  });

  it('sets security headers via helmet and serves Swagger UI at /api/docs', async () => {
    const { app } = buildTestApp();
    const health = await request(app).get('/api/health');
    expect(health.headers['x-content-type-options']).toBe('nosniff');

    const docs = await request(app).get('/api/docs/');
    expect(docs.status).toBe(200);
    expect(docs.text).toContain('swagger');
  });

  it('handles login rate-limiting cleanly behind a reverse proxy (X-Forwarded-For)', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const { app } = buildTestApp();
      const res = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '203.0.113.10')
        .send({ email: 'nobody@example.com', password: 'password123' });
      expect(res.status).toBe(401);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});

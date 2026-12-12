import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { buildTestApp } from './helpers';

const valid = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

describe('POST /api/auth/register', () => {
  it('registers a new user and never returns the password', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'user' });
    expect(res.body.user.id).toBeTypeOf('number');
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('stores the password hashed, not in plain text', async () => {
    const { app, db } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);
    const row = db.prepare('SELECT password_hash FROM users').get() as { password_hash: string };
    expect(row.password_hash).not.toBe(valid.password);
  });

  it('gives the admin role to configured admin emails', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'admin@example.com' });
    expect(res.body.user.role).toBe('admin');
  });

  it('rejects a duplicate email with 409 (case-insensitive)', async () => {
    const { app } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already/i);
  });

  it.each([
    ['missing name', { ...valid, name: '' }],
    ['invalid email', { ...valid, email: 'nope' }],
    ['short password', { ...valid, password: 'short' }],
  ])('rejects %s with 400', async (_label, body) => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });
});

describe('POST /api/auth/login', () => {
  it('returns a JWT and the user for valid credentials', async () => {
    const { app } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });
    expect(res.status).toBe(200);
    expect(res.body.token.split('.')).toHaveLength(3);
    expect(res.body.user.email).toBe(valid.email);
  });

  it('rejects a wrong password with 401', async () => {
    const { app } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('rejects an unknown email with the same 401', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'password123' });
    expect(res.status).toBe(401);
  });

  it('rejects malformed input with 400', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });
});

describe('authentication middleware', () => {
  it('blocks protected routes without a token (401)', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('blocks protected routes with an invalid token (401)', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/events').set('Authorization', 'Bearer garbage');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid JWT', async () => {
    const { app } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'user' });
  });

  it('rejects missing or invalid tokens with 401', async () => {
    const { app } = buildTestApp();
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer bad')).status).toBe(401);
  });
});

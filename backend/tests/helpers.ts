import request from 'supertest';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db';

export const ADMIN_EMAIL = 'admin@example.com';
export const NOW = new Date('2030-01-01T12:00:00.000Z');

/** Builds an app backed by a fresh SQLite database and a controllable clock. */
export function buildTestApp(now: () => Date = () => NOW) {
  const db = openDatabase(':memory:');
  const app = createApp({
    db,
    jwtSecret: 'test-secret',
    adminEmails: [ADMIN_EMAIL],
    now,
  });
  return { app, db };
}

export type TestApp = ReturnType<typeof buildTestApp>['app'];

export async function registerAndLogin(app: TestApp, email: string, password = 'password123', name = 'Test User') {
  await request(app).post('/api/auth/register').send({ name, email, password });
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token as string;
}

export const adminToken = (app: TestApp) => registerAndLogin(app, ADMIN_EMAIL, 'password123', 'Admin');
export const userToken = (app: TestApp, email = 'user@example.com') => registerAndLogin(app, email);

export function eventPayload(overrides: Record<string, unknown> = {}) {
  return {
    code: 'EVT-001',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    dateTime: '2030-02-01T19:00:00.000Z',
    price: 50,
    seatsAvailable: 100,
    ...overrides,
  };
}

export async function createEvent(app: TestApp, token: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send(eventPayload(overrides));
  return res;
}

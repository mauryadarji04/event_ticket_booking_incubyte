import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createApp } from './app';
import { systemClock } from './clock';
import { openDatabase } from './db';
import { env } from './env';

mkdirSync(dirname(env.dbPath), { recursive: true });
const db = openDatabase(env.dbPath);

if (env.jwtSecret === 'dev-only-secret-change-me') {
  console.warn('WARNING: using the default JWT secret. Set JWT_SECRET before deploying.');
}

const app = createApp({
  db,
  jwtSecret: env.jwtSecret,
  adminEmails: env.adminEmails,
  now: systemClock,
  corsOrigin: env.corsOrigin,
});

app.listen(env.port, () => {
  console.log(`Event Ticket Booking API listening on http://localhost:${env.port}`);
});

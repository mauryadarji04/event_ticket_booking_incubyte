import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { openDatabase } from './db';
import { env } from './env';
import { UserRepository } from './auth/auth.repository';
import { AuthService } from './auth/auth.service';
import { EventRepository } from './events/event.repository';
import { EventService } from './events/event.service';

/** Seeds demo accounts and events. Safe to run repeatedly. */
mkdirSync(dirname(env.dbPath), { recursive: true });
const db = openDatabase(env.dbPath);
const users = new UserRepository(db);
const auth = new AuthService(users, env.jwtSecret, env.adminEmails);
const events = new EventService(new EventRepository(db), () => new Date());

const adminEmail = env.adminEmails[0] ?? 'admin@example.com';
if (!users.findByEmail(adminEmail)) auth.register({ name: 'Admin', email: adminEmail, password: 'admin12345' });
if (!users.findByEmail('user@example.com')) auth.register({ name: 'Demo User', email: 'user@example.com', password: 'user12345' });

const day = 24 * 60 * 60 * 1000;
const inDays = (n: number, hour = 19) => {
  const d = new Date(Date.now() + n * day);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};

const demo = [
  { code: 'CON-001', name: 'Neon Nights Live', venue: 'Skyline Arena', category: 'concert', dateTime: inDays(10), price: 89, seatsAvailable: 120 },
  { code: 'CON-002', name: 'Acoustic Sundowner', venue: 'Lakeside Amphitheatre', category: 'concert', dateTime: inDays(24, 17), price: 45, seatsAvailable: 60 },
  { code: 'CNF-001', name: 'DevSummit 2027', venue: 'Grand Expo Centre', category: 'conference', dateTime: inDays(35, 9), price: 249, seatsAvailable: 300 },
  { code: 'CNF-002', name: 'AI in Practice Workshop', venue: 'Innovation Hub', category: 'conference', dateTime: inDays(18, 10), price: 120, seatsAvailable: 40 },
  { code: 'SPT-001', name: 'City Derby: United vs Rovers', venue: 'Metropolitan Stadium', category: 'sports', dateTime: inDays(7, 15), price: 35, seatsAvailable: 500 },
  { code: 'SPT-002', name: 'Marathon Finish Line Pass', venue: 'Riverside Park', category: 'sports', dateTime: inDays(45, 7), price: 15, seatsAvailable: 2 },
  { code: 'THR-001', name: 'Hamlet Reimagined', venue: 'Royal Theatre', category: 'theatre', dateTime: inDays(14, 20), price: 65, seatsAvailable: 150 },
  { code: 'THR-002', name: 'Midnight Improv Comedy', venue: 'The Basement Stage', category: 'theatre', dateTime: inDays(3, 21), price: 25, seatsAvailable: 0 },
];

let added = 0;
for (const e of demo) {
  try {
    events.create(e);
    added++;
  } catch {
    /* already seeded */
  }
}
console.log(`Seed complete. Admin: ${adminEmail} / admin12345, User: user@example.com / user12345. New events: ${added}`);

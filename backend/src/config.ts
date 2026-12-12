import type { Clock } from './clock';
import type { Db } from './db';

/** Everything the app needs injected, which keeps it testable (SOLID: dependency inversion). */
export interface AppConfig {
  db: Db;
  jwtSecret: string;
  /** Emails that receive the admin role on registration. */
  adminEmails: string[];
  /** Clock, injectable so tests can control "now". */
  now: Clock;
  /** Optional allowed CORS origin(s) for separated frontend deployments. */
  corsOrigin?: string;
}

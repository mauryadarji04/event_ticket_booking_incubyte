import type { Db } from './db';

/** Everything the app needs injected, which keeps it testable (SOLID: dependency inversion). */
export interface AppConfig {
  db: Db;
  jwtSecret: string;
  /** Emails that receive the admin role on registration. */
  adminEmails: string[];
  /** Clock, injectable so tests can control "now". */
  now: () => Date;
}

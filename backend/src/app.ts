import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { UserRepository } from './auth/auth.repository';
import { AuthService } from './auth/auth.service';
import { authRoutes } from './auth/auth.routes';
import { authenticate } from './auth/auth.middleware';
import { EventRepository } from './events/event.repository';
import { EventService } from './events/event.service';
import { eventRoutes } from './events/event.routes';
import { BookingRepository } from './bookings/booking.repository';
import { BookingService } from './bookings/booking.service';
import { bookingRoutes } from './bookings/booking.routes';
import type { AppConfig } from './config';
import { HttpError } from './errors';

/** Composition root: wires repositories, services and routes together. */
export function createApp(config: AppConfig) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const authService = new AuthService(
    new UserRepository(config.db),
    config.jwtSecret,
    config.adminEmails.map((e) => e.toLowerCase()),
  );

  const eventRepository = new EventRepository(config.db);
  const eventService = new EventService(eventRepository, config.now);
  const bookingService = new BookingService(new BookingRepository(config.db), eventRepository, config.now);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes(authService));

  // Everything below requires a valid token (events and bookings both live under /api).
  const requireAuth = authenticate(config.jwtSecret);
  app.use('/api/events', requireAuth, eventRoutes(eventService));
  app.use('/api', requireAuth, bookingRoutes(bookingService));

  app.use((_req, _res, next) => next(new HttpError(404, 'Route not found')));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    // Malformed JSON bodies surface as SyntaxError from express.json().
    if (err instanceof SyntaxError) return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

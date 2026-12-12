import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { authenticate } from './auth/auth.middleware';
import { UserRepository } from './auth/auth.repository';
import { authRoutes } from './auth/auth.routes';
import { AuthService } from './auth/auth.service';
import { BookingRepository } from './bookings/booking.repository';
import { bookingRoutes } from './bookings/booking.routes';
import { BookingService } from './bookings/booking.service';
import type { AppConfig } from './config';
import { HttpError } from './errors';
import { EventRepository } from './events/event.repository';
import { eventRoutes } from './events/event.routes';
import { EventService } from './events/event.service';
import { openApiSpec } from './openapi';

/** Composition root: wires repositories, services and routes together. */
export function createApp(config: AppConfig) {
  const app = express();
  // Trust the first reverse-proxy hop (Render/Nginx/Cloudflare) so rateLimit reads X-Forwarded-For without throwing.
  app.set('trust proxy', 1);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors(
      config.corsOrigin
        ? { origin: config.corsOrigin.split(',').map((o) => o.trim().replace(/\/+$/, '')), credentials: false }
        : undefined,
    ),
  );
  app.use(express.json());

  // Rate-limit login and register to slow brute-force attempts without throttling /auth/me.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' },
    skip: () => process.env.NODE_ENV === 'test',
  });

  const authService = new AuthService(
    new UserRepository(config.db),
    config.jwtSecret,
    config.adminEmails.map((e) => e.toLowerCase()),
  );

  const eventRepository = new EventRepository(config.db);
  const bookingRepository = new BookingRepository(config.db);
  const eventService = new EventService(eventRepository, config.now, bookingRepository);
  const bookingService = new BookingService(bookingRepository, eventRepository, config.now);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth', authRoutes(authService, config.jwtSecret));

  // Swagger UI at /api/docs
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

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

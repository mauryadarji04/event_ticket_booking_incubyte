import { Router } from 'express';
import { idParam } from '../events/event.routes';
import { parse } from '../validate';
import { bookSchema, type BookingService } from './booking.service';

/** Mounted at /api (behind authentication) because it spans /events and /bookings. */
export function bookingRoutes(service: BookingService): Router {
  const router = Router();

  router.post('/events/:id/book', (req, res) => {
    const { tickets } = parse(bookSchema, req.body);
    res.status(201).json(service.book(req.auth!.userId, idParam(req.params.id), tickets));
  });

  router.get('/bookings/me', (req, res) => {
    res.json(service.listForUser(req.auth!.userId));
  });

  router.post('/bookings/:id/cancel', (req, res) => {
    res.json(service.cancel(req.auth!.userId, idParam(req.params.id)));
  });

  return router;
}

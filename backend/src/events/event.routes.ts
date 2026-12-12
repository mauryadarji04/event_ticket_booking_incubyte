import { Router } from 'express';
import { requireAdmin } from '../auth/auth.middleware';
import { notFound } from '../errors';
import { parse } from '../validate';
import { addSeatsSchema, eventSchema, eventUpdateSchema, searchSchema, type EventService } from './event.service';

/** Parses an `:id` path parameter; a non-numeric id simply cannot match an event. */
export const idParam = (raw: string | string[]): number => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw notFound('Not found');
  return id;
};

export function eventRoutes(service: EventService): Router {
  const router = Router();

  router.get('/', (req, res) => {
    res.json(service.listUpcoming(parse(searchSchema, req.query)));
  });

  // Declared before '/:id' routes so "search" is never treated as an id.
  router.get('/search', (req, res) => {
    res.json(service.search(parse(searchSchema, req.query)));
  });

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json(service.create(parse(eventSchema, req.body)));
  });

  router.put('/:id', requireAdmin, (req, res) => {
    res.json(service.update(idParam(req.params.id), parse(eventUpdateSchema, req.body)));
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    service.delete(idParam(req.params.id));
    res.status(204).end();
  });

  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    const { seats } = parse(addSeatsSchema, req.body);
    res.json(service.addSeats(idParam(req.params.id), seats));
  });

  return router;
}

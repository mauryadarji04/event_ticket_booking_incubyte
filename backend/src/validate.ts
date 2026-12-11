import type { z } from 'zod';
import { badRequest } from './errors';

/** Parses `data` with a zod schema, turning failures into a 400 with a readable message. */
export function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const message = result.error.issues
      .map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message))
      .join('; ');
    throw badRequest(message);
  }
  return result.data;
}

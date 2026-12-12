import { z } from 'zod';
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

/** Positive integer schema shared by ticket booking, waitlist, and add-seats inputs. */
export function positiveInt(label: string) {
  const msg = `${label} must be a whole number of at least 1`;
  return z.number({ error: msg }).int(msg).min(1, msg);
}

/** ISO-8601 date-time string, normalised to UTC so string comparison orders correctly. */
export const isoDateTime = z
  .string()
  .refine((s) => !Number.isNaN(new Date(s).getTime()), 'Must be a valid date-time')
  .transform((s) => new Date(s).toISOString());

export const optionalNumber = (label: string) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v === '') return undefined;
      const n = Number(v);
      if (Number.isNaN(n)) {
        ctx.addIssue({ code: 'custom', message: `${label} must be a number` });
        return z.NEVER;
      }
      return n;
    });

export const optionalDate = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return undefined;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Date filters must be valid date-times' });
      return z.NEVER;
    }
    return d.toISOString();
  });

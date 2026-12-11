import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { forbidden, unauthorized } from '../errors';
import type { TokenPayload } from './auth.service';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: { userId: number; role: 'user' | 'admin' };
  }
}

/** Verifies the Bearer token and attaches the caller's identity to the request. */
export const authenticate =
  (jwtSecret: string) => (req: Request, _res: Response, next: NextFunction) => {
    const header = req.header('Authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return next(unauthorized());
    try {
      const payload = jwt.verify(token, jwtSecret) as unknown as TokenPayload;
      req.auth = { userId: Number(payload.sub), role: payload.role };
      next();
    } catch {
      next(unauthorized('Invalid or expired token'));
    }
  };

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (req.auth?.role !== 'admin') return next(forbidden('Admin access required'));
  next();
};

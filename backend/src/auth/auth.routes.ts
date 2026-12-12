import { Router } from 'express';
import { authenticate } from './auth.middleware';
import { parse } from '../validate';
import { loginSchema, registerSchema, type AuthService } from './auth.service';

export function authRoutes(service: AuthService, jwtSecret: string): Router {
  const router = Router();

  router.post('/register', (req, res) => {
    const user = service.register(parse(registerSchema, req.body));
    res.status(201).json({ user });
  });

  router.post('/login', (req, res) => {
    res.json(service.login(parse(loginSchema, req.body)));
  });

  // Validates the stored token and returns the current user — used by the frontend on load.
  router.get('/me', authenticate(jwtSecret), (req, res) => {
    const user = service.findById(req.auth!.userId);
    if (!user) { res.status(401).json({ error: 'User not found' }); return; }
    res.json({ user });
  });

  return router;
}

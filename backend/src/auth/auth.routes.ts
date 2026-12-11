import { Router } from 'express';
import { parse } from '../validate';
import { loginSchema, registerSchema, type AuthService } from './auth.service';

export function authRoutes(service: AuthService): Router {
  const router = Router();

  router.post('/register', (req, res) => {
    const user = service.register(parse(registerSchema, req.body));
    res.status(201).json({ user });
  });

  router.post('/login', (req, res) => {
    res.json(service.login(parse(loginSchema, req.body)));
  });

  return router;
}

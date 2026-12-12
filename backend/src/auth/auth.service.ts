import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { conflict, unauthorized } from '../errors';
import { toPublicUser, type PublicUser, type UserRepository } from './auth.repository';

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email('A valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
});

export interface TokenPayload {
  sub: number;
  role: 'user' | 'admin';
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly jwtSecret: string,
    private readonly adminEmails: string[],
  ) {}

  register(input: z.infer<typeof registerSchema>): PublicUser {
    if (this.users.findByEmail(input.email)) throw conflict('An account with this email already exists');
    const role = this.adminEmails.includes(input.email.toLowerCase()) ? 'admin' : 'user';
    const hash = bcrypt.hashSync(input.password, 10);
    return toPublicUser(this.users.create(input.name, input.email, hash, role));
  }

  findById(id: number): PublicUser | undefined {
    const user = this.users.findById(id);
    return user ? toPublicUser(user) : undefined;
  }

  login(input: z.infer<typeof loginSchema>): { token: string; user: PublicUser } {
    const user = this.users.findByEmail(input.email);
    // Same message for unknown email and wrong password so accounts cannot be enumerated.
    if (!user || !bcrypt.compareSync(input.password, user.password_hash)) {
      throw unauthorized('Invalid email or password');
    }
    const payload: TokenPayload = { sub: user.id, role: user.role };
    const token = jwt.sign(payload, this.jwtSecret, { expiresIn: '12h' });
    return { token, user: toPublicUser(user) };
  }
}

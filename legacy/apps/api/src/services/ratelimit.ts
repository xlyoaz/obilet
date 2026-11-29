import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { clientIp } from './geo';

/** Generic per-IP limiter for read endpoints. */
export const readLimiter = rateLimit({
  windowMs: 60_000,
  limit: 240,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req: Request) => clientIp(req),
  message: { error: 'rate_limited', message: 'Çok fazla istek. Lütfen biraz bekleyin.' },
});

/** Tighter limiter for search + autocomplete. */
export const searchLimiter = rateLimit({
  windowMs: 60_000,
  limit: 90,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req: Request) => clientIp(req),
  message: { error: 'rate_limited', message: 'Çok fazla arama. Lütfen biraz bekleyin.' },
});

/** Very tight limiter for card / OTP / 3DS submissions. */
export const sensitiveLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req: Request) => clientIp(req),
  message: { error: 'rate_limited', message: 'Çok fazla deneme. Lütfen biraz bekleyin.' },
});

/** Admin login limiter: 8 attempts per 10 minutes per IP. */
export const loginLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req: Request) => clientIp(req),
  message: { error: 'rate_limited', message: 'Çok fazla giriş denemesi.' },
});

/** Session bootstrap limiter: prevents session-spam. */
export const sessionLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req: Request) => clientIp(req),
  message: { error: 'rate_limited', message: 'Çok fazla oturum açıldı.' },
});

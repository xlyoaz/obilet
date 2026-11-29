import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit CSRF: a random value lives in a readable cookie, the client
 * echoes it back in `x-csrf-token`. Combined with SameSite=Lax session cookies
 * this blocks cross-site form posts on every mutating route.
 */
export function issueCsrf(res: Response, name = 'ob_csrf'): string {
  const existing = res.req?.cookies?.[name];
  const token = typeof existing === 'string' && existing.length === 64 ? existing : crypto.randomBytes(32).toString('hex');
  res.cookie(name, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

export function csrfGuard(cookieName = 'ob_csrf') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }
    const cookie = (req.cookies?.[cookieName] as string | undefined) ?? '';
    const header = String(req.headers['x-csrf-token'] ?? '');
    if (!cookie || !header || cookie.length !== header.length) {
      res.status(403).json({ error: 'csrf', message: 'Oturum doğrulaması başarısız (CSRF).' });
      return;
    }
    const a = Buffer.from(cookie);
    const b = Buffer.from(header);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'csrf', message: 'Oturum doğrulaması başarısız (CSRF).' });
      return;
    }
    next();
  };
}

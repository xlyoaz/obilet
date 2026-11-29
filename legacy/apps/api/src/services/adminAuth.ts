import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../db';
import { config } from '../config';
import { clientIp } from './geo';

export const ADMIN_COOKIE = 'ob_admin';
export const ADMIN_CSRF_COOKIE = 'ob_admin_csrf';

export interface AdminClaims {
  sub: string;
  email: string;
  name: string;
  scope: 'admin';
}

export function signAdminToken(user: { id: string; email: string; displayName: string }): string {
  const claims: AdminClaims = { sub: user.id, email: user.email, name: user.displayName, scope: 'admin' };
  return jwt.sign(claims, config.adminJwtSecret, { expiresIn: `${config.adminSessionHours}h` });
}

export function verifyAdminToken(token: string): AdminClaims | null {
  try {
    const decoded = jwt.verify(token, config.adminJwtSecret) as AdminClaims;
    if (decoded?.scope !== 'admin' || !decoded.sub) return null;
    return decoded;
  } catch {
    return null;
  }
}

export interface AdminRequest extends Request {
  admin?: AdminClaims;
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    maxAge: config.adminSessionHours * 60 * 60 * 1000,
    path: '/',
  };
}

function ipAllowed(ip: string): boolean {
  if (config.ipAllowlist.length === 0) return true;
  return config.ipAllowlist.some((entry) => entry === ip || entry === '*');
}

export async function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): Promise<void> {
  const token = (req.cookies?.[ADMIN_COOKIE] as string | undefined) ?? '';
  if (!token) {
    res.status(401).json({ error: 'unauthenticated', message: 'Giriş gerekli.' });
    return;
  }
  const claims = verifyAdminToken(token);
  if (!claims) {
    res.status(401).json({ error: 'unauthenticated', message: 'Oturum süresi doldu.' });
    return;
  }
  if (!ipAllowed(clientIp(req))) {
    res.status(403).json({ error: 'ip_blocked', message: 'IP adresiniz izinli değil.' });
    return;
  }
  const exists = await prisma.adminUser.findUnique({ where: { id: claims.sub }, select: { id: true } });
  if (!exists) {
    res.status(401).json({ error: 'unauthenticated', message: 'Kullanıcı bulunamadı.' });
    return;
  }
  req.admin = claims;
  next();
}

export async function authenticate(email: string, password: string, totp: string): Promise<
  { ok: true; user: { id: string; email: string; displayName: string } } | { ok: false; reason: 'credentials' | 'totp' }
> {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.adminUser.findUnique({ where: { email: normalized } });
  if (!user) return { ok: false, reason: 'credentials' };

  const bcrypt = await import('bcryptjs');
  const passwordOk = await bcrypt.compare(password, user.passwordHash);
  if (!passwordOk) return { ok: false, reason: 'credentials' };

  const { authenticator } = await import('otplib');
  const totpOk = authenticator.check(totp.replace(/\s/g, ''), user.totpSecret);
  if (!totpOk) return { ok: false, reason: 'totp' };

  await prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return { ok: true, user: { id: user.id, email: user.email, displayName: user.displayName } };
}

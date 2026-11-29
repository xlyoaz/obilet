import jwt from 'jsonwebtoken';
import crypto from 'crypto';

/**
 * Server-side auth helpers. Works on Vercel: no session store, everything is
 * signed state carried in httpOnly cookies (visitor) and a JWT (admin).
 */

export const ADMIN_COOKIE = 'ob_admin';
export const VISITOR_COOKIE = 'ob_vid';

function adminSecret(): string {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) throw new Error('ADMIN_JWT_SECRET missing');
  return secret;
}

function visitorSecret(): string {
  return process.env.VISITOR_JWT_SECRET || adminSecret();
}

export interface VisitorClaims {
  sid: string;
  slug: string;
  scope: 'visitor';
}

export function signVisitor(claims: { id: string; slug: string }): string {
  const payload: VisitorClaims = { sid: claims.id, slug: claims.slug, scope: 'visitor' };
  return jwt.sign(payload, visitorSecret(), { expiresIn: '24h' });
}

export function verifyVisitor(token: string): VisitorClaims | null {
  try {
    const decoded = jwt.verify(token, visitorSecret()) as VisitorClaims;
    return decoded?.scope === 'visitor' && decoded.sid ? decoded : null;
  } catch {
    return null;
  }
}

export interface AdminClaims {
  sub: string;
  email: string;
  name: string;
  scope: 'admin';
}

export function signAdmin(user: { id: string; email: string; displayName: string }): string {
  const hours = Number(process.env.ADMIN_SESSION_HOURS || 12);
  const claims: AdminClaims = { sub: user.id, email: user.email, name: user.displayName, scope: 'admin' };
  return jwt.sign(claims, adminSecret(), { expiresIn: `${hours}h` });
}

export function verifyAdmin(token: string): AdminClaims | null {
  try {
    const decoded = jwt.verify(token, adminSecret()) as AdminClaims;
    return decoded?.scope === 'admin' && decoded.sub ? decoded : null;
  } catch {
    return null;
  }
}

export function cookieBase() {
  return {
    httpOnly: true as const,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

/** AES-256-GCM for card PAN + CVV at rest. */
function cardKey(): Buffer {
  const raw = process.env.CARD_KEY || '';
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, 'hex');
  return crypto.createHash('sha256').update(raw || 'dev-card-key').digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', cardKey(), iv, { authTagLength: 16 });
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return `${iv.toString('base64')}.${cipher.getAuthTag().toString('base64')}.${enc.toString('base64')}`;
}

export function decryptSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !dataB64) return '';
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', cardKey(), Buffer.from(ivB64, 'base64'), {
      authTagLength: 16,
    });
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

/** Double-submit CSRF: readable cookie + matching header on every mutation. */
export function csrfValid(cookieValue: string | undefined, headerValue: string | undefined): boolean {
  if (!cookieValue || !headerValue) return false;
  if (cookieValue.length !== headerValue.length) return false;
  const a = Buffer.from(cookieValue);
  const b = Buffer.from(headerValue);
  return crypto.timingSafeEqual(a, b);
}

export function newCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** 6-digit OTP. */
export function generateOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

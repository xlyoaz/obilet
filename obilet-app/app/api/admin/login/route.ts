import { NextRequest } from 'next/server';
import { json, fail, checkCsrf } from '@/lib/http';
import { prisma } from '@/lib/db';
import { signAdmin, cookieBase, ADMIN_COOKIE } from '@/lib/auth';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const attempts = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 8;
}

/** email + password + TOTP; issues the 12h httpOnly admin cookie. */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  if (rateLimited(ip)) return fail(429, 'rate_limited', 'Çok fazla giriş denemesi.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const totp = String(body.totp ?? '').replace(/\s/g, '');
  if (!email || !password || !totp) return fail(400, 'validation', messages.admin.loginFailed);

  const user = await prisma.adminUser.findUnique({ where: { email } });
  if (!user) return fail(401, 'credentials', messages.admin.loginFailed);

  const bcrypt = await import('bcryptjs');
  const passwordOk = await bcrypt.compare(password, user.passwordHash);
  if (!passwordOk) return fail(401, 'credentials', messages.admin.loginFailed);

  const { authenticator } = await import('otplib');
  const totpOk = authenticator.check(totp, user.totpSecret);
  if (!totpOk) return fail(401, 'totp', messages.admin.totpInvalid);

  await prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => undefined);

  const token = signAdmin(user);
  const response = json({ user: { sub: user.id, email: user.email, name: user.displayName } });
  response.cookies.set(ADMIN_COOKIE, token, { ...cookieBase(), maxAge: Number(process.env.ADMIN_SESSION_HOURS || 12) * 3600 });
  return response;
}

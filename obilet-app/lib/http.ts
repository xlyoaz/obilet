import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  signVisitor,
  verifyVisitor,
  cookieBase,
  csrfValid,
  newCsrfToken,
  VISITOR_COOKIE,
  ADMIN_COOKIE,
  verifyAdmin,
} from '@/lib/auth';
import { parseUa, resolveGeo, clientIp } from '@/lib/geo';
import { newSessionId } from '@/lib/session';
import type { Step } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ---------------------------- helpers ---------------------------- */

export function json(data: unknown, init?: number | ResponseInit): NextResponse {
  const response = typeof init === 'number' ? NextResponse.json(data, { status: init }) : NextResponse.json(data, init);
  response.headers.set('cache-control', 'no-store');
  return response;
}

export function fail(status: number, error: string, message: string, fields?: Array<{ field: string; message: string }>) {
  return json({ error, message, ...(fields ? { fields } : {}) }, status);
}

/** Reads and validates the double-submit CSRF pair for any mutation. */
export function checkCsrf(req: NextRequest): boolean {
  const cookie = req.cookies.get('ob_csrf')?.value;
  const header = req.headers.get('x-csrf-token') ?? undefined;
  return csrfValid(cookie, header);
}

export function ensureCsrfCookie(response: NextResponse): NextResponse {
  if (!response.cookies.get('ob_csrf')) {
    response.cookies.set('ob_csrf', newCsrfToken(), {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 12 * 60 * 60,
    });
  }
  return response;
}

export async function requireVisitor(req: NextRequest) {
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const cookie = req.cookies.get(VISITOR_COOKIE)?.value;
  const claims = verifyVisitor(bearer || cookie || '');
  if (!claims) return null;
  const session = await prisma.session.findUnique({ where: { id: claims.sid } });
  return session;
}

export async function requireAdmin(req: NextRequest) {
  const token = req.cookies.get(ADMIN_COOKIE)?.value;
  const claims = verifyAdmin(token || '');
  if (!claims) return null;
  const allow = (process.env.ADMIN_IP_ALLOWLIST || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allow.length > 0) {
    const ip = clientIp(req.headers);
    if (!allow.includes(ip) && !allow.includes('*')) return null;
  }
  return claims;
}

export interface RequestMeta {
  ip: string;
  ua: string;
  device: string;
  browser: string;
  os: string;
  geo: string;
  country: string;
  countryCode: string;
  city: string;
}

export function requestMeta(req: NextRequest): RequestMeta {
  const headers = req.headers;
  const ip = clientIp(headers);
  const ua = headers.get('user-agent') ?? '';
  const parsed = parseUa(ua);
  const geo = resolveGeo(headers, ip);
  return {
    ip,
    ua,
    device: parsed.device,
    browser: parsed.browser,
    os: parsed.os,
    geo: geo.label,
    country: geo.country,
    countryCode: geo.countryCode,
    city: geo.city,
  };
}

export async function createSession(req: NextRequest, entryUrl: string, referrer: string | null) {
  const meta = requestMeta(req);
  const id = newSessionId();
  const session = await prisma.session.create({
    data: {
      id,
      slug: id,
      ip: meta.ip,
      ua: meta.ua.slice(0, 1000),
      device: meta.device,
      browser: meta.browser,
      os: meta.os,
      geo: meta.geo,
      country: meta.country,
      countryCode: meta.countryCode,
      city: meta.city,
      referrer: referrer?.slice(0, 500) ?? null,
      entryUrl: entryUrl.slice(0, 500),
      step: 'LANDING',
      stepChangedAt: new Date(),
      lastSeenAt: new Date(),
      isOnline: true,
      draft: {},
    },
  });
  const token = signVisitor(session);
  return { session, token };
}

/** Appends an immutable event row used by the admin timeline. */
export async function addEvent(sessionId: string, type: string, payload: Record<string, unknown> = {}) {
  await prisma.event
    .create({ data: { sessionId, type, payload: payload as never } })
    .catch(() => undefined);
}

export async function touch(sessionId: string) {
  await prisma.session
    .update({ where: { id: sessionId }, data: { lastSeenAt: new Date(), isOnline: true } })
    .catch(() => undefined);
}

export async function setStep(sessionId: string, step: Step, reason: string, extra: Record<string, unknown> = {}) {
  const updated = await prisma.session.update({
    where: { id: sessionId },
    data: {
      step,
      stepChangedAt: new Date(),
      lastSeenAt: new Date(),
      ...(step === 'DONE' || step === 'FAILED' || step === 'ABANDONED' ? { finishedAt: new Date() } : {}),
      ...(extra as Record<string, never>),
    },
  });
  await addEvent(sessionId, 'step', { step, reason });
  return updated;
}

/** Queues an operator command for the visitor's poll loop. */
export async function queueCommand(sessionId: string, payload: Record<string, unknown>) {
  await prisma.operatorCommand.create({ data: { sessionId, payload: payload as never } }).catch(() => undefined);
}

export function setVisitorCookie(response: NextResponse, token: string) {
  response.cookies.set(VISITOR_COOKIE, token, { ...cookieBase(), maxAge: 24 * 60 * 60 });
  return response;
}

import { customAlphabet } from 'nanoid';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { Prisma, type Session } from '@prisma/client';
import { prisma } from '../db';
import { config } from '../config';
import { clientIp, parseUa, resolveGeo } from './geo';
import { sessionSlug } from '@obilet/shared';

const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
export const newSessionId = customAlphabet(alphabet, 12);

export const VISITOR_COOKIE = 'ob_vid';

export interface VisitorClaims {
  sid: string;
  slug: string;
  scope: 'visitor';
}

export function signVisitorToken(session: Pick<Session, 'id' | 'slug'>): string {
  const claims: VisitorClaims = { sid: session.id, slug: session.slug, scope: 'visitor' };
  return jwt.sign(claims, config.visitorJwtSecret, { expiresIn: '24h' });
}

export function verifyVisitorToken(token: string): VisitorClaims | null {
  try {
    const decoded = jwt.verify(token, config.visitorJwtSecret) as VisitorClaims;
    if (decoded?.scope !== 'visitor' || !decoded.sid) return null;
    return decoded;
  } catch {
    return null;
  }
}

export interface SessionRequest extends Request {
  session?: Session;
}

/**
 * Visitor auth: the site sends `Authorization: Bearer <token>` (kept in
 * memory + cookie) and we resolve the Session row for every mutation.
 */
export async function requireVisitor(req: SessionRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';
  const cookieToken = (req.cookies?.[VISITOR_COOKIE] as string | undefined) ?? '';
  const token = bearer || cookieToken;
  if (!token) {
    res.status(401).json({ error: 'unauthenticated', message: 'Oturum bulunamadı.' });
    return;
  }
  const claims = verifyVisitorToken(token);
  if (!claims) {
    res.status(401).json({ error: 'unauthenticated', message: 'Oturum geçersiz.' });
    return;
  }
  const session = await prisma.session.findUnique({ where: { id: claims.sid } });
  if (!session) {
    res.status(401).json({ error: 'unauthenticated', message: 'Oturum bulunamadı.' });
    return;
  }
  req.session = session;
  next();
}

export function visitorFromToken(token: string): VisitorClaims | null {
  return verifyVisitorToken(token);
}

export interface CreateSessionInput {
  referrer: string | null;
  entryUrl: string;
  inviteToken?: string | null;
}

export async function createSession(req: Request, input: CreateSessionInput): Promise<Session> {
  const ip = clientIp(req);
  const ua = req.headers['user-agent'] || '';
  const parsed = parseUa(ua);
  const geo = resolveGeo(req.headers as Record<string, string | string[] | undefined>, ip);
  const id = newSessionId();

  return prisma.session.create({
    data: {
      id,
      slug: sessionSlug(id),
      ip,
      ua: ua.slice(0, 1000),
      device: parsed.device,
      browser: parsed.browser,
      os: parsed.os,
      country: geo.country,
      countryCode: geo.countryCode,
      city: geo.city,
      geo: geo.label,
      referrer: input.referrer?.slice(0, 500) ?? null,
      entryUrl: input.entryUrl.slice(0, 500),
      step: 'LANDING',
      stepChangedAt: new Date(),
      isOnline: true,
      lastSeenAt: new Date(),
      draft: {},
    },
  });
}

export interface DraftShape {
  search?: { originId: string; destinationId: string; date: string; passengers: number } | null;
  trip?: unknown;
  seats?: number[];
  passengers?: unknown;
  card?: unknown;
  bank?: { stage: 'select' | 'import'; bank: string | null } | null;
  import?: unknown;
  threeDsPassword?: string | null;
  cardSubmittingAt?: string | null;
  banner?: string | null;
}

export function readDraft(session: Session): DraftShape {
  const raw = (session.draft ?? {}) as Record<string, unknown>;
  return raw as DraftShape;
}

export async function updateDraft(sessionId: string, patch: Partial<DraftShape>): Promise<void> {
  await prisma.$executeRaw`
    UPDATE "Session"
    SET "draft" = COALESCE("draft", '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb,
        "lastSeenAt" = NOW()
    WHERE "id" = ${sessionId}
  `;
}

export async function setStep(
  sessionId: string,
  step: Session['step'],
  reason: string,
  extra: Prisma.SessionUpdateInput = {},
): Promise<Session> {
  const updated = await prisma.session.update({
    where: { id: sessionId },
    data: {
      step,
      stepChangedAt: new Date(),
      lastSeenAt: new Date(),
      ...extra,
      ...(step === 'DONE' || step === 'FAILED' || step === 'ABANDONED' ? { finishedAt: new Date() } : {}),
    },
  });
  await addEvent(sessionId, 'step', { step, reason });
  return updated;
}

export async function touch(sessionId: string): Promise<void> {
  await prisma.session.update({
    where: { id: sessionId },
    data: { lastSeenAt: new Date(), isOnline: true },
  });
}

export async function addEvent(
  sessionId: string,
  type: string,
  payload: Record<string, unknown> = {},
): Promise<void> {
  await prisma.event.create({ data: { sessionId, type, payload: payload as Prisma.InputJsonValue } });
}

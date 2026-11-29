import { Router } from 'express';
import { prisma } from '../db';
import { readLimiter, searchLimiter, sessionLimiter } from '../services/ratelimit';
import { clientIp } from '../services/geo';
import {
  createSession,
  signVisitorToken,
  VISITOR_COOKIE,
  addEvent,
} from '../services/session';
import { notifyLanding } from './visitor';
import { searchTrips, listCities, listOperators, findTrip } from '../services/trips';
import { messages, isValidTravelDate } from '@obilet/shared';
import { issueCsrf } from '../services/csrf';
import { toSessionDto } from '../services/realtime';

export const publicRouter = Router();

/** CSRF bootstrap for the site: sets a readable token cookie. */
publicRouter.get('/csrf', (_req, res) => {
  const token = issueCsrf(res, 'ob_csrf');
  res.json({ token });
});

/**
 * Session bootstrap. The visitor lands → we create a Session row, issue the
 * signed visitor token (cookie + body) and post the Telegram session-open card.
 */
publicRouter.post('/session', sessionLimiter, async (req, res) => {
  const session = await createSession(req, {
    referrer: typeof req.body?.referrer === 'string' ? req.body.referrer : (req.headers.referer as string) || null,
    entryUrl: typeof req.body?.entryUrl === 'string' ? req.body.entryUrl : String(req.headers.referer || '/'),
    inviteToken: typeof req.body?.invite === 'string' ? req.body.invite : null,
  });
  const token = signVisitorToken(session);
  res.cookie(VISITOR_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
  await addEvent(session.id, 'session_open', { ip: clientIp(req), ua: session.ua.slice(0, 120) });
  await notifyLanding(session);
  const fresh = await prisma.session.findUnique({ where: { id: session.id } });
  res.json({ token, session: toSessionDto(fresh ?? session) });
});

publicRouter.get('/cities', readLimiter, async (req, res) => {
  const q = String(req.query.q ?? '');
  const cities = await listCities(q, 12);
  res.json({ cities });
});

publicRouter.get('/operators', readLimiter, async (_req, res) => {
  const operators = await listOperators();
  res.json({ operators });
});

publicRouter.post('/trips/search', searchLimiter, async (req, res) => {
  const originId = String(req.body?.originId ?? '');
  const destinationId = String(req.body?.destinationId ?? '');
  const date = String(req.body?.date ?? '');

  if (!originId || !destinationId) {
    res.status(400).json({ error: 'validation', message: messages.validation.originRequired });
    return;
  }
  if (!isValidTravelDate(date)) {
    res.status(400).json({ error: 'validation', message: messages.validation.datePast });
    return;
  }
  const payload = await searchTrips({ originId, destinationId, date });
  res.json(payload);
});

publicRouter.get('/trips/:id', readLimiter, async (req, res) => {
  const trip = await findTrip(req.params.id);
  if (!trip) {
    res.status(404).json({ error: 'not_found', message: messages.trips.emptyTitle });
    return;
  }
  res.json({ trip });
});

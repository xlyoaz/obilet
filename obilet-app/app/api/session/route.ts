import { NextRequest } from 'next/server';
import { checkCsrf, createSession, json, fail, setVisitorCookie } from '@/lib/http';
import { openSession, toDto } from '@/lib/funnel';
import { prisma } from '@/lib/db';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Creates the visitor session row and issues the signed visitor cookie. */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const entryUrl = String(body.entryUrl ?? '/').slice(0, 400);
  const referrer = body.referrer ? String(body.referrer) : req.headers.get('referer');

  const { session, token } = await createSession(req, entryUrl, referrer ?? null);

  // Session open work (event log, step flip, Telegram topic + card) runs AFTER
  // the response so a slow/absent Telegram never delays the visitor.
  void openSession(session.id).catch(() => undefined);

  const fresh = await prisma.session.findUnique({ where: { id: session.id } });

  // NOTE: never rotate the CSRF cookie here — /api/csrf owns that value and
  // the client echoes it on every mutation.
  const response = json({ token, session: toDto(fresh ?? session), messages: messages.landing.title });
  setVisitorCookie(response, token);
  return response;
}

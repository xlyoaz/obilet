import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Marks the newest captured card as "flagged" and mirrors it on the session. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const flagged = Boolean(body.flagged);

  const card = await prisma.card.findFirst({
    where: { sessionId: params.id },
    orderBy: { createdAt: 'desc' },
  });
  if (!card) return fail(404, 'not_found', messages.admin.sessions.noCard);

  await prisma.card.update({ where: { id: card.id }, data: { flagged } });
  await prisma.session.update({ where: { id: params.id }, data: { cardFlagged: flagged } });
  return json({ ok: true, flagged });
}

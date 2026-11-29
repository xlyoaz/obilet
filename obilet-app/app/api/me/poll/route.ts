import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor, touch } from '@/lib/http';
import { prisma } from '@/lib/db';
import { buildState } from '@/lib/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Visitor long-poll. Serverless Vercel has no persistent socket, so the client
 * polls this every few seconds with its own step: the response carries the
 * authoritative step plus any queued operator command, and marks presence.
 */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clientStep = String(body.step ?? '');

  await touch(session.id);

  const [queued, state] = await Promise.all([
    prisma.operatorCommand.findMany({
      where: { sessionId: session.id, deliveredAt: null },
      orderBy: { createdAt: 'asc' },
      take: 10,
    }),
    buildState(session.id),
  ]);

  if (queued.length > 0) {
    await prisma.operatorCommand.updateMany({
      where: { id: { in: queued.map((row) => row.id) } },
      data: { deliveredAt: new Date() },
    });
  }

  const changed = state ? state.session.step !== clientStep : false;

  // The operator console sets `snapshotAt` when an admin opens a live view; ack
  // it by reporting the pending snapshot so the recorder re-baselines the DOM.
  const wantsSnapshot = Boolean(session.snapshotAt);
  if (wantsSnapshot) {
    await prisma.session.update({ where: { id: session.id }, data: { snapshotAt: null } });
  }

  return json({
    step: state?.session.step ?? session.step,
    changed,
    commands: queued.map((row) => row.payload),
    snapshot: wantsSnapshot,
    online: true,
    serverTime: new Date().toISOString(),
  });
}

import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const onlineCutoff = new Date(Date.now() - 10_000);

  const [onlineNow, sessionsToday, cardsCaptured, smsSent, threeDsReached, conversions, cardEvents, feed] =
    await Promise.all([
      prisma.session.count({ where: { isOnline: true, lastSeenAt: { gte: onlineCutoff } } }),
      prisma.session.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.card.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.smsLog.count({ where: { direction: 'OUT', createdAt: { gte: startOfDay } } }),
      prisma.session.count({ where: { step: 'THREEDS' } }),
      prisma.order.count({ where: { status: 'APPROVED', createdAt: { gte: startOfDay } } }),
      prisma.event.findMany({
        where: { type: 'card_submitted' },
        select: { sessionId: true, ts: true },
        orderBy: { ts: 'desc' },
        take: 200,
      }),
      prisma.event.findMany({
        orderBy: { ts: 'desc' },
        take: 20,
        include: { session: { select: { device: true, geo: true, ip: true } } },
      }),
    ]);

  const ids = [...new Set(cardEvents.map((e) => e.sessionId))];
  const starts = new Map<string, number>();
  if (ids.length > 0) {
    const rows = await prisma.session.findMany({ where: { id: { in: ids } }, select: { id: true, createdAt: true } });
    for (const row of rows) starts.set(row.id, row.createdAt.getTime());
  }
  const deltas = cardEvents
    .map((e) => {
      const start = starts.get(e.sessionId);
      return start ? e.ts.getTime() - start : null;
    })
    .filter((v): v is number => v !== null && v >= 0);
  const avgTimeToCardMs = deltas.length > 0 ? Math.round(deltas.reduce((a, b) => a + b, 0) / deltas.length) : 0;

  return json({
    counters: { onlineNow, sessionsToday, cardsCaptured, smsSent, threeDsReached, conversions, avgTimeToCardMs },
    feed: feed.map((row) => ({
      id: row.id,
      sessionId: row.sessionId,
      type: row.type,
      payload: row.payload,
      ts: row.ts.toISOString(),
      device: row.session?.device ?? null,
      geo: row.session?.geo ?? null,
      ip: row.session?.ip ?? null,
    })),
    connections: { visitors: onlineNow, admins: 0 },
  });
}

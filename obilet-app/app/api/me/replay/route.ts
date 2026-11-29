import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Stores an rrweb batch as an append-only chunk (latest 60 chunks kept). */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const events = Array.isArray(body.events) ? body.events.slice(0, 200) : [];
  if (events.length === 0) return json({ ok: true, stored: 0 });

  const last = await prisma.replayChunk.findFirst({
    where: { sessionId: session.id },
    orderBy: { seq: 'desc' },
    select: { seq: true },
  });
  const seq = (last?.seq ?? 0) + 1;

  await prisma.replayChunk.create({
    data: { sessionId: session.id, seq, events: events as never },
  });

  // Keep the buffer bounded: drop everything older than 60 chunks.
  if (seq > 60) {
    await prisma.replayChunk.deleteMany({ where: { sessionId: session.id, seq: { lt: seq - 60 } } });
  }

  return json({ ok: true, stored: events.length, seq });
}

/** Returns the concatenated replay for the admin live view. */
export async function GET(req: NextRequest) {
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');
  const chunks = await prisma.replayChunk.findMany({
    where: { sessionId: session.id },
    orderBy: { seq: 'asc' },
  });
  const events = chunks.flatMap((chunk) => (chunk.events as unknown[]) ?? []);
  return json({ events });
}

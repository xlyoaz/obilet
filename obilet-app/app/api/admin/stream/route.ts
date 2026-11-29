import { NextRequest } from 'next/server';
import { fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { maskIp, flagEmoji } from '@/lib/geo';
import { toDto } from '@/lib/funnel';
import { decryptSecret } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Server-Sent Events stream powering the admin live view. Vercel functions
 * support streaming responses, so we push a delta every 2.5s for up to ~50s
 * (under the default function timeout) and the client reconnects automatically.
 * Replaces the WebSocket fan-out of the compose stack.
 */
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const watch = req.nextUrl.searchParams.get('session');
  const encoder = new TextEncoder();
  let cursor = new Date(Date.now() - 1500);

  // Opening a live view asks the recorder for a fresh baseline snapshot, so an
  // operator never joins mid-stream without a DOM they can render.
  if (watch) {
    await prisma.session
      .update({ where: { id: watch }, data: { snapshotAt: new Date() } })
      .catch(() => undefined);
  }

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      send('ready', { ok: true, at: new Date().toISOString() });

      const tick = async () => {
        try {
          const since = cursor;
          cursor = new Date();

          const [sessions, events, fields] = await Promise.all([
            prisma.session.findMany({
              where: watch ? { id: watch } : { lastSeenAt: { gte: new Date(Date.now() - 15 * 60_000) } },
              orderBy: { lastSeenAt: 'desc' },
              take: watch ? 1 : 40,
            }),
            prisma.event.findMany({
              where: { ts: { gte: since }, ...(watch ? { sessionId: watch } : {}) },
              orderBy: { ts: 'asc' },
              take: 60,
            }),
            prisma.event.findMany({
              where: { type: 'field', ts: { gte: new Date(Date.now() - 60_000) }, ...(watch ? { sessionId: watch } : {}) },
              orderBy: { ts: 'desc' },
              take: 25,
            }),
          ]);

          send('sessions', sessions.map((row) => ({ ...toDto(row), ipMasked: maskIp(row.ip), flag: flagEmoji(row.countryCode) })));
          send('events', events.map((row) => ({ id: row.id, sessionId: row.sessionId, type: row.type, payload: row.payload, ts: row.ts.toISOString() })));
          send('fields', fields.map((row) => ({ sessionId: row.sessionId, ...(row.payload as Record<string, unknown>), ts: row.ts.toISOString() })));

          if (watch) {
            const session = sessions[0];
            const chunks = await prisma.replayChunk.findMany({
              where: { sessionId: watch, ts: { gte: new Date(Date.now() - 20_000) } },
              orderBy: { seq: 'asc' },
            });
            if (chunks.length > 0) {
              send('rrweb', { sessionId: watch, events: chunks.flatMap((c) => (c.events as unknown[]) ?? []) });
            }
            if (session) {
              const card = await prisma.card.findFirst({ where: { sessionId: watch }, orderBy: { createdAt: 'desc' } });
              if (card) {
                send('card', {
                  numberMasked: `•••• ${card.last4}`,
                  brand: card.brand,
                  bank: card.bank,
                  luhnOk: card.luhnOk,
                  holder: card.holder,
                  expiry: card.expiry,
                  cvv: decryptSecret(card.cvvEnc),
                });
              }
            }
          }
        } catch (err) {
          send('error', { message: (err as Error).message });
        }
      };

      await tick();
      const interval = setInterval(() => void tick(), 2500);
      const stop = setTimeout(() => {
        clearInterval(interval);
        send('bye', { at: new Date().toISOString() });
        controller.close();
      }, 50_000);

      req.signal.addEventListener('abort', () => {
        clearInterval(interval);
        clearTimeout(stop);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}

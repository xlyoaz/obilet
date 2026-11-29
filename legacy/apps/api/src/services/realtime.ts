import { EventEmitter } from 'events';
import type { Server as HttpServer, IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { Session } from '@prisma/client';
import { CHANNELS, publish, redisSub, pushRrweb } from '../redis';
import { prisma } from '../db';
import { config } from '../config';
import { verifyVisitorToken } from './session';
import { verifyAdminToken, ADMIN_COOKIE } from './adminAuth';
import { parseUa } from './geo';
import type { SessionDto, WsServerMessage, OperatorCommand, Step } from '@obilet/shared';
import { maskIp } from './geo';

interface Client {
  ws: WebSocket;
  role: 'visitor' | 'admin';
  sessionId?: string;
}

const clients = new Set<Client>();
export const bus = new EventEmitter();
bus.setMaxListeners(0);

export function toSessionDto(session: Session): SessionDto {
  const now = Date.now();
  return {
    id: session.id,
    slug: session.slug,
    step: session.step as Step,
    ip: session.ip,
    geo: session.geo ?? 'Bilinmiyor',
    country: session.country,
    city: session.city,
    countryCode: session.countryCode,
    ua: session.ua,
    device: session.device,
    browser: session.browser,
    os: session.os,
    referrer: session.referrer,
    isOnline: session.isOnline && now - session.lastSeenAt.getTime() < config.offlineAfterMs,
    lastSeenAt: session.lastSeenAt.toISOString(),
    createdAt: session.createdAt.toISOString(),
    finishedAt: session.finishedAt?.toISOString() ?? null,
    attempts: session.attempts,
    hasCard: false,
    hasImport: false,
    timeOnStepMs: now - session.stepChangedAt.getTime(),
    totalDurationMs: (session.finishedAt ?? new Date()).getTime() - session.createdAt.getTime(),
  };
}

export function adminSessionDto(session: Session, extras: { hasCard: boolean; hasImport: boolean }): SessionDto {
  const dto = toSessionDto(session);
  return { ...dto, hasCard: extras.hasCard, hasImport: extras.hasImport };
}

function send(client: Client, message: WsServerMessage): void {
  if (client.ws.readyState === WebSocket.OPEN) {
    client.ws.send(JSON.stringify(message));
  }
}

export function broadcastAdmin(message: WsServerMessage): void {
  for (const client of clients) {
    if (client.role === 'admin') send(client, message);
  }
}

export function sendToVisitor(sessionId: string, message: WsServerMessage): boolean {
  let delivered = false;
  for (const client of clients) {
    if (client.role === 'visitor' && client.sessionId === sessionId) {
      send(client, message);
      delivered = true;
    }
  }
  return delivered;
}

export function clientCount(): { visitors: number; admins: number } {
  let visitors = 0;
  let admins = 0;
  for (const c of clients) {
    if (c.role === 'visitor') visitors += 1;
    else admins += 1;
  }
  return { visitors, admins };
}

export function visitorOnline(sessionId: string): boolean {
  for (const c of clients) {
    if (c.role === 'visitor' && c.sessionId === sessionId && c.ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

/** Publish to every instance, including this one, through Redis. */
export async function fanout(channel: string, payload: unknown): Promise<void> {
  await publish(channel, payload).catch((err) => console.error('[realtime] publish failed', (err as Error).message));
}

/** Local handler for a Redis message; exported for wiring in startRealtime. */
function applyRedisMessage(channel: string, raw: string): void {
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return;
  }
  switch (channel) {
    case CHANNELS.sessionNew:
      broadcastAdmin({ t: 'session:new', session: payload as SessionDto });
      break;
    case CHANNELS.sessionUpdate:
      broadcastAdmin({ t: 'session:update', session: payload as SessionDto });
      break;
    case CHANNELS.field: {
      const p = payload as { sessionId: string; field: string; value: string; ts: string };
      broadcastAdmin({ t: 'field', ...p });
      break;
    }
    case CHANNELS.rrweb: {
      const p = payload as { sessionId: string; events: unknown[] };
      broadcastAdmin({ t: 'rrweb', sessionId: p.sessionId, events: p.events });
      break;
    }
    case CHANNELS.presence: {
      const p = payload as { sessionId: string; online: boolean; ts: string };
      broadcastAdmin({ t: 'presence', ...p });
      break;
    }
    case CHANNELS.event: {
      const p = payload as { sessionId: string; type: string; payload: Record<string, unknown>; ts: string };
      broadcastAdmin({ t: 'event', ...p });
      break;
    }
    case CHANNELS.command: {
      const p = payload as { sessionId: string; command: OperatorCommand };
      sendToVisitor(p.sessionId, { t: 'command', sessionId: p.sessionId, command: p.command });
      break;
    }
    default:
      break;
  }
}

export async function startRealtime(server: HttpServer): Promise<WebSocketServer> {
  const wss = new WebSocketServer({ server, path: '/rt', maxPayload: 512 * 1024 });

  await redisSub.subscribe(
    CHANNELS.sessionNew,
    CHANNELS.sessionUpdate,
    CHANNELS.field,
    CHANNELS.rrweb,
    CHANNELS.presence,
    CHANNELS.event,
    CHANNELS.command,
  );
  redisSub.on('message', (channel: string, message: string) => applyRedisMessage(channel, message));

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const client: Client = { ws, role: 'visitor' };
    let authed = false;

    const closeTimer = setTimeout(() => {
      if (!authed) {
        try {
          ws.close(4001, 'auth timeout');
        } catch {
          /* ignore */
        }
      }
    }, 8000);

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      const type = String(msg.t ?? '');

      if (type === 'admin-hello') {
        // The admin JWT lives in an httpOnly cookie, so the browser socket
        // authenticates with the cookie sent during the WS handshake.
        const cookieHeader = req.headers.cookie ?? '';
        const cookieToken = cookieHeader
          .split(';')
          .map((part) => part.trim())
          .find((part) => part.startsWith(`${ADMIN_COOKIE}=`))
          ?.slice(ADMIN_COOKIE.length + 1);
        const claims = verifyAdminToken(decodeURIComponent(cookieToken ?? '') || String(msg.token ?? ''));
        if (!claims) {
          ws.send(JSON.stringify({ t: 'error', message: 'unauthorized' }));
          ws.close(4003, 'unauthorized');
          return;
        }
        client.role = 'admin';
        authed = true;
        clearTimeout(closeTimer);
        clients.add(client);
        send(client, { t: 'ready' });
        return;
      }

      if (type === 'hello') {
        const sessionId = String(msg.sessionId ?? '');
        const token = String(msg.token ?? '');
        const claims = verifyVisitorToken(token);
        if (!claims || claims.sid !== sessionId) {
          ws.send(JSON.stringify({ t: 'error', message: 'unauthorized' }));
          ws.close(4003, 'unauthorized');
          return;
        }
        client.role = 'visitor';
        client.sessionId = sessionId;
        authed = true;
        clearTimeout(closeTimer);
        clients.add(client);
        send(client, { t: 'ready', sessionId });

        await prisma.session
          .update({ where: { id: sessionId }, data: { isOnline: true, lastSeenAt: new Date() } })
          .catch(() => undefined);
        await fanout(CHANNELS.presence, { sessionId, online: true, ts: new Date().toISOString() });
        return;
      }

      if (!authed) return;

      if (type === 'heartbeat') {
        const sessionId = String(msg.sessionId ?? client.sessionId ?? '');
        if (!sessionId) return;
        await prisma.session
          .update({ where: { id: sessionId }, data: { lastSeenAt: new Date(), isOnline: true } })
          .catch(() => undefined);
        await fanout(CHANNELS.presence, { sessionId, online: true, ts: new Date().toISOString() });
        return;
      }

      if (type === 'rrweb') {
        const sessionId = String(msg.sessionId ?? client.sessionId ?? '');
        const events = Array.isArray(msg.events) ? (msg.events as unknown[]) : [];
        if (!sessionId || events.length === 0) return;
        await pushRrweb(sessionId, events).catch(() => undefined);
        await fanout(CHANNELS.rrweb, { sessionId, events });
        return;
      }

      if (type === 'field') {
        const sessionId = String(msg.sessionId ?? client.sessionId ?? '');
        const field = String(msg.field ?? '').slice(0, 40);
        const value = String(msg.value ?? '').slice(0, 512);
        if (!sessionId || !field) return;
        const payload = { sessionId, field, value, ts: new Date().toISOString() };
        await prisma.event
          .create({ data: { sessionId, type: 'field', payload: { field, value } } })
          .catch(() => undefined);
        await fanout(CHANNELS.field, payload);
        return;
      }

      if (type === 'step') {
        const sessionId = String(msg.sessionId ?? client.sessionId ?? '');
        const step = String(msg.step ?? '');
        if (!sessionId || !step) return;
        await fanout(CHANNELS.event, {
          sessionId,
          type: 'step-client',
          payload: { step },
          ts: new Date().toISOString(),
        });
      }
    });

    ws.on('close', async () => {
      clearTimeout(closeTimer);
      clients.delete(client);
      if (client.role === 'visitor' && client.sessionId) {
        const stillOnline = visitorOnline(client.sessionId);
        if (!stillOnline) {
          await prisma.session
            .update({ where: { id: client.sessionId }, data: { isOnline: false } })
            .catch(() => undefined);
          await fanout(CHANNELS.presence, {
            sessionId: client.sessionId,
            online: false,
            ts: new Date().toISOString(),
          });
        }
      }
    });

    ws.on('error', () => {
      clients.delete(client);
    });
  });

  // Presence sweeper: anything that missed 10s of heartbeats flips offline.
  setInterval(async () => {
    const cutoff = new Date(Date.now() - config.offlineAfterMs);
    const stale = await prisma.session
      .findMany({
        where: { isOnline: true, lastSeenAt: { lt: cutoff } },
        select: { id: true },
        take: 200,
      })
      .catch(() => []);
    if (stale.length === 0) return;
    await prisma.session
      .updateMany({ where: { id: { in: stale.map((s) => s.id) } }, data: { isOnline: false } })
      .catch(() => undefined);
    for (const row of stale) {
      await fanout(CHANNELS.presence, { sessionId: row.id, online: false, ts: new Date().toISOString() });
    }
  }, config.heartbeatMs * 2).unref?.();

  return wss;
}

export function deviceSummary(ua: string): string {
  const meta = parseUa(ua);
  return `${meta.device} · ${meta.browser} · ${meta.os}`;
}

export function maskedIp(ip: string): string {
  return maskIp(ip);
}

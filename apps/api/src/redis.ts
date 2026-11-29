import Redis from 'ioredis';
import { config } from './config';

/**
 * Redis keeps the hot path off Postgres: pub/sub for multi-instance WS fan-out,
 * the rrweb buffer, the 24h trip cache, draft copies and rate-limit counters.
 */
export const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: null,
  lazyConnect: false,
  retryStrategy: (times) => Math.min(times * 200, 5000),
});

export const redisSub = new Redis(config.redisUrl, {
  maxRetriesPerRequest: null,
  lazyConnect: false,
  retryStrategy: (times) => Math.min(times * 200, 5000),
});

redis.on('error', (err) => {
  console.error('[redis] error', err.message);
});
redisSub.on('error', (err) => {
  console.error('[redis:sub] error', err.message);
});

export const CHANNELS = {
  sessionNew: 'ob:session:new',
  sessionUpdate: 'ob:session:update',
  field: 'ob:field',
  rrweb: 'ob:rrweb',
  presence: 'ob:presence',
  command: 'ob:command',
  event: 'ob:event',
} as const;

export function rrwebKey(sessionId: string): string {
  return `ob:rrweb:${sessionId}`;
}

export function draftKey(sessionId: string): string {
  return `ob:draft:${sessionId}`;
}

export function otpKey(sessionId: string): string {
  return `ob:otp:${sessionId}`;
}

export function tripCacheKey(originId: string, destinationId: string, date: string): string {
  return `ob:trips:${originId}:${destinationId}:${date}`;
}

export async function pushRrweb(sessionId: string, events: unknown[]): Promise<void> {
  if (!events.length) return;
  const key = rrwebKey(sessionId);
  await redis.rpush(key, ...events.map((e) => JSON.stringify(e)));
  await redis.ltrim(key, -4000, -1);
  await redis.expire(key, 60 * 60 * 24 * 3);
}

export async function readRrweb(sessionId: string): Promise<unknown[]> {
  const rows = await redis.lrange(rrwebKey(sessionId), 0, -1);
  return rows
    .map((r) => {
      try {
        return JSON.parse(r);
      } catch {
        return null;
      }
    })
    .filter((x) => x !== null);
}

export async function publish(channel: string, payload: unknown): Promise<void> {
  await redis.publish(channel, JSON.stringify(payload));
}

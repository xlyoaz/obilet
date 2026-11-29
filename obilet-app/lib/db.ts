import { PrismaClient } from '@prisma/client';

/**
 * Neon-aware singleton.
 *
 * Notes for the Vercel runtime:
 *  · The DIRECT endpoint is used (not `-pooler`) because Prisma's prepared
 *    statements are ~5x faster there; `connection_limit=1` keeps it safe.
 *  · The client is cached on `globalThis` so warm invocations reuse the pool
 *    instead of paying a TCP+TLS+auth handshake on every request.
 */
declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma =
  global.__prisma ??
  new PrismaClient({
    log: process.env.PRISMA_LOG === '1' ? ['warn', 'error'] : ['error'],
  });

global.__prisma = prisma;

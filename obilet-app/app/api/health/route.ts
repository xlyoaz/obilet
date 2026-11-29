import { json } from '@/lib/http';
import { prisma } from '@/lib/db';
import { telegramEnabled } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Liveness probe: confirms the function, Postgres and Telegram wiring. */
export async function GET() {
  let db = false;
  let counts = { cities: 0, operators: 0, trips: 0 };
  try {
    const [cities, operators, trips] = await Promise.all([
      prisma.city.count(),
      prisma.operator.count(),
      prisma.trip.count(),
    ]);
    db = true;
    counts = { cities, operators, trips };
  } catch {
    db = false;
  }
  return json({
    ok: db,
    service: 'obilet-clone',
    runtime: 'vercel',
    db,
    counts,
    telegram: telegramEnabled(),
    now: new Date().toISOString(),
  });
}

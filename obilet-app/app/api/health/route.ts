import { json } from '@/lib/http';
import { prisma } from '@/lib/db';
import { telegramEnabled } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Liveness probe: confirms the function, Postgres and Telegram wiring. */
export async function GET() {
  let db = false;
  let counts = { cities: 0, operators: 0, trips: 0 };
  let error: string | null = null;
  try {
    const [cities, operators, trips] = await Promise.all([
      prisma.city.count(),
      prisma.operator.count(),
      prisma.trip.count(),
    ]);
    db = true;
    counts = { cities, operators, trips };
  } catch (err) {
    db = false;
    // Surfaced so a broken deployment (bad URL, suspended branch, missing
    // client) is diagnosable from the probe instead of a bare `db:false`.
    error = (err as Error).message
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 4)
      .join(' | ')
      .slice(0, 500);
  }
  return json({
    ok: db,
    service: 'obilet-clone',
    runtime: 'vercel',
    db,
    counts,
    error,
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
    hasObiletToken: Boolean(process.env.OBILET_API_TOKEN),
    telegram: telegramEnabled(),
    now: new Date().toISOString(),
  });
}

import { NextRequest } from 'next/server';
import { json, fail } from '@/lib/http';
import { searchTrips } from '@/lib/trips';
import { isValidTravelDate, messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Proxies live obilet journeys, falling back to the seeded Postgres dataset. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const originId = String(body.originId ?? '');
  const destinationId = String(body.destinationId ?? '');
  const date = String(body.date ?? '');

  if (!originId || !destinationId) return fail(400, 'validation', messages.validation.originRequired);
  if (!isValidTravelDate(date)) return fail(400, 'validation', messages.validation.datePast);

  try {
    const payload = await searchTrips({ originId, destinationId, date, passengers: 1 });
    return json(payload);
  } catch (err) {
    console.error('[trips/search]', (err as Error).message);
    return json({ trips: [], source: 'seed', cachedAt: new Date().toISOString() });
  }
}

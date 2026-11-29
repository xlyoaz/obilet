import { NextRequest } from 'next/server';
import { json } from '@/lib/http';
import { searchTrips } from '@/lib/trips';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Upstream partner logos are served from a numeric partner id only. */
const LOGO = (operatorId: string) =>
  /^\d+$/.test(operatorId)
    ? `https://s3.eu-central-1.amazonaws.com/static.obilet.com/images/partner/${operatorId}-sm.png`
    : '';

/** Istanbul wall-clock (`HH:MM`). */
function hhmm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '00:00';
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/**
 * Mirrors the contract the ZIP's sefer.js expects:
 *   POST { originId, destId, originName, destName, date }
 *   → { journeys: [...], source: 'live' | 'seed' | 'unavailable' }
 *
 * Both the live proxy and the seeded fallback run through `searchTrips`, so the
 * mirror gets the same normalised shape as every other screen instead of
 * re-deriving times and prices from a raw upstream row.
 *
 * `id` stays a string: seeded ids are
 * `<originId>-<destinationId>-<date>-<slug>-<HHMM>`, so they cannot be coerced
 * to a number. The seat map resolves those and `live-<journeyId>` itself.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const originId = String(body.originId ?? '');
  const destId = String(body.destId ?? '');
  const date = String(body.date ?? '');

  if (!originId || !destId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return json({ journeys: [], source: 'unavailable', error: 'validation' }, 400);
  }

  const payload = await searchTrips({ originId, destinationId: destId, date, passengers: 1 });

  const journeys = payload.trips.map((trip) => ({
    id: trip.id,
    partnerId: String(trip.operator.id),
    partnerName: trip.operator.name,
    logo: LOGO(String(trip.operator.id)),
    busType: trip.busType,
    departure: hhmm(trip.departureAt),
    arrival: hhmm(trip.arrivalAt),
    departureDate: new Date(trip.departureAt).toISOString().slice(0, 10),
    durationText:
      trip.durationMinutes % 60
        ? `${Math.floor(trip.durationMinutes / 60)}s ${trip.durationMinutes % 60}dk`
        : `${Math.floor(trip.durationMinutes / 60)}s`,
    durationMin: trip.durationMinutes,
    originStation: trip.origin.station,
    destStation: trip.destination.station,
    price: Math.round(Number(trip.price)),
    currency: 'TRY',
    availableSeats: trip.availableSeats,
    totalSeats: trip.totalSeats,
    features: trip.services,
    rating: trip.operator.rating,
  }));

  return json({
    journeys,
    source: payload.source === 'live' ? 'live' : journeys.length > 0 ? 'seed' : 'unavailable',
  });
}

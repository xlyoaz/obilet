import { NextRequest } from 'next/server';
import { json } from '@/lib/http';
import { fetchJourneys, type RawJourney } from '@/lib/obilet';
import { prisma } from '@/lib/db';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const LOGO = (partnerId: number) =>
  `https://s3.eu-central-1.amazonaws.com/static.obilet.com/images/partner/${partnerId}-sm.png`;

const TR_OFFSET = 3 * 3600 * 1000;

function durationText(hhmmss: string): { text: string; minutes: number } {
  const [h, m] = hhmmss.split(':').map(Number);
  const hours = Number.isFinite(h) ? h : 0;
  const mins = Number.isFinite(m) ? m : 0;
  return {
    text: mins ? `${hours}s ${mins}dk` : `${hours}s`,
    minutes: hours * 60 + mins,
  };
}

/** Istanbul wall-clock time plus offset, so the client sees the same clock obilet shows. */
function localTime(iso: string): { hhmm: string; date: string; ms: number } {
  const base = new Date(`${iso}${iso.endsWith('Z') ? '' : '+03:00'}`);
  const shifted = new Date(base.getTime() + TR_OFFSET);
  return {
    hhmm: `${String(shifted.getUTCHours()).padStart(2, '0')}:${String(shifted.getUTCMinutes()).padStart(2, '0')}`,
    date: shifted.toISOString().slice(0, 10),
    ms: base.getTime(),
  };
}

function normalise(raw: RawJourney) {
  const j = raw.journey ?? ({} as RawJourney['journey']);
  const dep = j.departure ? localTime(j.departure) : null;
  const arr = j.arrival ? localTime(j.arrival) : null;
  const { text, minutes } = durationText(j.duration ?? '0:0:0');
  const seats = raw['is-active'] === false || j.available === false ? 0 : (raw['available-seats'] ?? 0);
  const price = Number(j['internet-price'] ?? j['original-price'] ?? 0);

  return {
    id: raw.id,
    partnerId: raw['partner-id'],
    partnerName: raw['partner-name'] ?? '',
    logo: raw['partner-id'] ? LOGO(raw['partner-id']) : '',
    busType: raw['bus-type'] ?? '2+2',
    departure: dep?.hhmm ?? '',
    arrival: arr?.hhmm ?? '',
    departureDate: dep?.date ?? '',
    durationText: text,
    durationMin: minutes,
    originStation: j.origin ?? '',
    destStation: j.destination ?? '',
    price: Math.round(price),
    currency: j.currency ?? 'TRY',
    availableSeats: seats,
    totalSeats: raw['total-seats'] ?? 0,
    features: (j.features ?? []).filter((f): f is string => typeof f === 'string'),
    rating: raw['partner-rating'] ? Math.round(raw['partner-rating'] * 10) / 10 : null,
    _ms: dep?.ms ?? 0,
  };
}

/**
 * Mirrors the contract the ZIP's sefer.js expects:
 *   POST { originId, destId, originName, destName, date }
 *   → { journeys: [...], source: 'live' | 'seed' | 'unavailable' }
 *
 * Live obilet data wins. If the upstream fails we serve the seeded Postgres
 * rows so the route is never empty, and flag the source accordingly.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const originId = Number(body.originId ?? 0);
  const destId = Number(body.destId ?? 0);
  const date = String(body.date ?? '');
  const originName = String(body.originName ?? '');
  const destName = String(body.destName ?? '');

  if (!originId || !destId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return json({ journeys: [], source: 'unavailable', error: 'validation' }, 400);
  }

  const live = await fetchJourneys(originId, destId, date);
  if (live && live.length > 0) {
    const now = Date.now();
    const journeys = live
      .map(normalise)
      // obilet hides already-departed buses for today
      .filter((j) => j._ms === 0 || j._ms >= now - 60_000)
      .sort((a, b) => a._ms - b._ms)
      .map(({ _ms, ...rest }) => rest);
    return json({ journeys, source: 'live' });
  }

  // --- fallback: seeded dataset, using the ZIP's own field names ---
  const start = new Date(`${date}T00:00:00+03:00`);
  const end = new Date(`${date}T23:59:59.999+03:00`);
  const rows = await prisma.trip.findMany({
    where: {
      departureAt: { gte: start, lte: end },
      ...(originName
        ? { origin: { name: { contains: originName.split(' ')[0], mode: 'insensitive' } } }
        : {}),
      ...(destName ? { destination: { name: { contains: destName.split(' ')[0], mode: 'insensitive' } } } : {}),
    },
    include: { operator: true, origin: true, destination: true },
    orderBy: { departureAt: 'asc' },
    take: 200,
  });

  const journeys = rows.map((row) => {
    const dep = new Date(row.departureAt.getTime() + TR_OFFSET);
    const arr = new Date(row.arrivalAt.getTime() + TR_OFFSET);
    const hhmm = (d: Date) =>
      `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    return {
      id: row.id,
      partnerId: row.operator.id,
      partnerName: row.operator.name,
      logo: row.operator.logo,
      busType: row.operator.layout,
      departure: hhmm(dep),
      arrival: hhmm(arr),
      departureDate: row.departureAt.toISOString().slice(0, 10),
      durationText: row.durationMinutes % 60 ? `${Math.floor(row.durationMinutes / 60)}s ${row.durationMinutes % 60}dk` : `${Math.floor(row.durationMinutes / 60)}s`,
      durationMin: row.durationMinutes,
      originStation: `${row.origin.name} Otogarı`,
      destStation: `${row.destination.name} Otogarı`,
      price: Number(row.price),
      currency: 'TRY',
      availableSeats: row.availableSeats,
      totalSeats: row.totalSeats,
      features: row.services,
      rating: row.operator.rating,
    };
  });

  return json({
    journeys,
    source: journeys.length > 0 ? 'seed' : live === null ? 'unavailable' : 'seed',
    message: journeys.length === 0 ? messages.trips.emptyBody : undefined,
  });
}

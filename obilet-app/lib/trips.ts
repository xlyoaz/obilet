import { prisma } from './db';
import { fetchJourneys, type RawJourney } from './obilet';
import type { OperatorDto, SearchRequest, TripDto, TripSource } from './shared';

function toOperatorDto(op: {
  id: string;
  name: string;
  slug: string;
  logo: string;
  rating: number;
  amenities: string[];
  layout: string;
}): OperatorDto {
  return {
    id: op.id,
    name: op.name,
    slug: op.slug,
    logo: op.logo,
    rating: op.rating,
    amenities: op.amenities,
    layout: op.layout === '2+1' ? '2+1' : '2+2',
  };
}

/* ------------------------------------------------------------------ */
/* live journey fetch                                                 */
/* ------------------------------------------------------------------ */

/**
 * obilet's API is not a plain JSON endpoint: every call carries a
 * `device-session` obtained from `/client/getsession`, and the envelope is
 * `{ status: 'Success' | 'Failure', data }`. Posting a flat body without a
 * session is answered with `Failure`, which is what made live search dead.
 */
interface DeviceSession {
  'session-id': string;
  'device-id': string;
}

let deviceCache: { ds: DeviceSession; at: number } | null = null;

function apiBase(): string {
  return (process.env.OBILET_API_URL || 'https://v2-api.obilet.com/api').replace(/\/$/, '');
}

async function apiPost<T>(path: string, body: unknown, signal: AbortSignal): Promise<T | null> {
  const res = await fetch(`${apiBase()}${path}`, {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Basic ${process.env.OBILET_API_TOKEN}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) return null;
  const envelope = (await res.json()) as { status?: string; data?: T } | null;
  if (envelope?.status !== 'Success') return null;
  return (envelope.data ?? null) as T | null;
}

async function deviceSession(signal: AbortSignal, force = false): Promise<DeviceSession | null> {
  if (!force && deviceCache && Date.now() - deviceCache.at < 6 * 3600 * 1000) return deviceCache.ds;
  const ds = await apiPost<DeviceSession>(
    '/client/getsession',
    {
      type: 1,
      connection: { 'ip-address': '165.114.41.21', port: '5117' },
      browser: { name: 'Chrome', version: '120.0.0.0' },
    },
    signal,
  );
  if (!ds?.['session-id']) return null;
  deviceCache = { ds, at: Date.now() };
  return ds;
}

/**
 * Maps one raw `journey/getbusjourneys` row to the DTO shared by the list and
 * by single-trip resolution. Keeping it in one place is what lets a picked
 * `live-*` id resolve to exactly the journey the visitor was looking at.
 */
function mapLiveJourney(
  row: RawJourney,
  index: number,
  params: SearchRequest,
  origin: { id: string; name: string },
  destination: { id: string; name: string },
): TripDto {
  const journey = row.journey ?? ({} as RawJourney['journey']);
  const partner = String(row['partner-name'] ?? 'Firma');
  const partnerId = String(row['partner-id'] ?? index);
  // Departure carries a full ISO timestamp even though the date was pinned.
  const depIso = String(journey.departure ?? '');
  const dep = depIso.slice(11, 16) || '00:00';
  const arrivalIso = String(journey.arrival ?? '');
  const arr = arrivalIso.slice(11, 16) || '00:00';
  const price = Number(journey['internet-price'] ?? journey['original-price'] ?? 0);
  const available = Number(row['available-seats'] ?? 0);
  const total = Number(row['total-seats'] ?? 46);
  const sold = Math.max(0, total - available);
  const departureAt = depIso ? new Date(depIso) : new Date(`${params.date}T${dep}:00+03:00`);
  const arrivalAt = arrivalIso ? new Date(arrivalIso) : new Date(`${params.date}T${arr}:00+03:00`);
  const durationMinutes = Math.max(
    60,
    Math.round((arrivalAt.getTime() - departureAt.getTime()) / 60000),
  );
  const journeyId = row.id !== undefined && row.id !== null ? String(row.id) : '';
  return {
    // Keep the real obilet journey id in the display id; `-145`-style suffixes
    // are not valid seat-map ids, the upstream only accepts the number.
    id: journeyId ? `live-${journeyId}` : `live-${partnerId}-${dep.replace(':', '')}-${index}`,
    source: 'live',
    operator: {
      id: partnerId,
      name: partner,
      slug: partner.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      logo: `/obilet/ops/${partnerId}.png`,
      rating: 4.3,
      amenities: ['Wi-Fi', 'Prize'],
      layout: '2+2',
    },
    origin: { id: origin.id, name: origin.name, station: String(journey.origin ?? `${origin.name} Otogarı`) },
    destination: { id: destination.id, name: destination.name, station: String(journey.destination ?? `${destination.name} Otogarı`) },
    departureAt: departureAt.toISOString(),
    arrivalAt: new Date(departureAt.getTime() + durationMinutes * 60000).toISOString(),
    durationMinutes,
    price,
    totalSeats: total,
    availableSeats: available,
    soldSeats: Array.from({ length: sold }, (_, i) => i + 1),
    femaleSeats: [],
    busType: String(row['bus-type'] ?? 'Standart'),
    services: ['Wi-Fi', 'Prize', 'Servis'],
  };
}

/**
 * Resolves a `live-*` trip id straight from the upstream.
 *
 * Live journeys are never persisted, so the funnel cannot look them up by
 * primary key. The id only carries the upstream journey id (or a positional
 * fallback when it had none), so the list is refetched for the saved search
 * and matched the same way it was built.
 */
export async function resolveLiveTrip(
  search: SearchRequest,
  tripId: string,
): Promise<TripDto | null> {
  if (!process.env.OBILET_API_TOKEN) return null;
  try {
    const origin = await prisma.city.findUnique({ where: { id: search.originId } });
    const destination = await prisma.city.findUnique({ where: { id: search.destinationId } });
    if (!origin || !destination) return null;
    const rows = await fetchJourneys(Number(search.originId), Number(search.destinationId), search.date);
    if (!Array.isArray(rows)) return null;
    const mapped = rows.map((row, index) => mapLiveJourney(row, index, search, origin, destination));
    const now = Date.now();
    return (
      mapped.find(
        (trip) => trip.id === tripId && new Date(trip.departureAt).getTime() >= now - 60_000,
      ) ?? null
    );
  } catch (err) {
    console.error('[trips] live resolve failed', (err as Error).message);
    return null;
  }
}

/**
 * Live proxy to obilet's public journey endpoint. When the upstream is slow,
 * blocked or unconfigured we return null and the caller falls back to Postgres
 * so the demo can never show an empty list.
 *
 * The request body is kebab-case and the departure date carries a time
 * (`YYYY-MM-DDT00:00:00`); times and prices live under the nested `journey`
 * object of each row, not at the top level.
 */
async function fetchLive(params: SearchRequest): Promise<TripDto[] | null> {
  if (!process.env.OBILET_API_TOKEN) return null;
  try {
    const origin = await prisma.city.findUnique({ where: { id: params.originId } });
    const destination = await prisma.city.findUnique({ where: { id: params.destinationId } });
    if (!origin || !destination) return null;

    const rows = await fetchJourneys(
      Number(params.originId),
      Number(params.destinationId),
      params.date,
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const mapped = rows.map((row, index) => mapLiveJourney(row, index, params, origin, destination));

    // obilet keeps already-departed buses for today; drop them so a live
    // search is never padded with journeys that can no longer be boarded.
    const now = Date.now();
    return mapped.filter((j) => new Date(j.departureAt).getTime() >= now - 60_000);
  } catch (err) {
    console.error('[trips] live fetch failed', (err as Error).message);
    return null;
  }
}

async function seedTrips(params: SearchRequest): Promise<TripDto[]> {
  const dayStart = new Date(`${params.date}T00:00:00+03:00`);
  const dayEnd = new Date(`${params.date}T23:59:59.999+03:00`);
  const rows = await prisma.trip.findMany({
    where: {
      originId: params.originId,
      destinationId: params.destinationId,
      departureAt: { gte: dayStart, lte: dayEnd },
    },
    include: { operator: true, origin: true, destination: true },
    orderBy: { departureAt: 'asc' },
  });

  return rows.map((row) => ({
    id: row.id,
    source: 'seed' as TripSource,
    operator: toOperatorDto(row.operator),
    origin: { id: row.origin.id, name: row.origin.name, station: `${row.origin.name} Otogarı` },
    destination: { id: row.destination.id, name: row.destination.name, station: `${row.destination.name} Otogarı` },
    departureAt: row.departureAt.toISOString(),
    arrivalAt: row.arrivalAt.toISOString(),
    durationMinutes: row.durationMinutes,
    price: Number(row.price),
    totalSeats: row.totalSeats,
    availableSeats: row.availableSeats,
    soldSeats: row.soldSeats,
    femaleSeats: row.femaleSeats,
    busType: row.busType,
    services: row.services,
  }));
}

export async function searchTrips(params: SearchRequest): Promise<{ trips: TripDto[]; source: TripSource; cachedAt: string }> {
  let live: TripDto[] | null = null;
  let trips: TripDto[] = [];
  try {
    live = await fetchLive(params);
    trips = live ?? (await seedTrips(params));
  } catch (err) {
    // A cold or unreachable database must not 500 the results page; the
    // client shows its empty state instead of a broken view.
    console.error('[trips] search failed', (err as Error).message);
  }
  return {
    trips,
    source: (live ? 'live' : 'seed') as TripSource,
    cachedAt: new Date().toISOString(),
  };
}

export async function findTrip(tripId: string): Promise<TripDto | null> {
  const row = await prisma.trip.findUnique({
    where: { id: tripId },
    include: { operator: true, origin: true, destination: true },
  });
  if (!row) return null;
  return {
    id: row.id,
    source: 'seed',
    operator: toOperatorDto(row.operator),
    origin: { id: row.origin.id, name: row.origin.name, station: `${row.origin.name} Otogarı` },
    destination: { id: row.destination.id, name: row.destination.name, station: `${row.destination.name} Otogarı` },
    departureAt: row.departureAt.toISOString(),
    arrivalAt: row.arrivalAt.toISOString(),
    durationMinutes: row.durationMinutes,
    price: Number(row.price),
    totalSeats: row.totalSeats,
    availableSeats: row.availableSeats,
    soldSeats: row.soldSeats,
    femaleSeats: row.femaleSeats,
    busType: row.busType,
    services: row.services,
  };
}

export async function listCities(query: string, limit = 12) {
  const q = query.trim();
  const rows = await prisma.city.findMany({
    where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
    orderBy: [{ name: 'asc' }],
    take: limit,
  });
  return rows.map((c) => ({ id: c.id, name: c.name, plate: c.plate, region: c.region }));
}

export async function listOperators() {
  const rows = await prisma.operator.findMany({ orderBy: { name: 'asc' } });
  return rows.map((op) => toOperatorDto(op));
}

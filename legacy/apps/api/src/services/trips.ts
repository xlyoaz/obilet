import { prisma } from '../db';
import { redis, tripCacheKey } from '../redis';
import { config } from '../config';
import type { OperatorDto, TripDto, TripSource } from '@obilet/shared';

interface SearchParams {
  originId: string;
  destinationId: string;
  date: string;
}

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

/**
 * Live proxy to obilet's public journey endpoint. When the upstream is slow,
 * blocked or unconfigured we return null and the caller falls back to Postgres
 * so the demo can never show an empty list.
 */
async function fetchLive(params: SearchParams): Promise<TripDto[] | null> {
  if (!config.obilet.token) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.obilet.timeoutMs);
  try {
    const origin = await prisma.city.findUnique({ where: { id: params.originId } });
    const destination = await prisma.city.findUnique({ where: { id: params.destinationId } });
    if (!origin || !destination) return null;

    const res = await fetch(`${config.obilet.apiUrl}/journey/getbusjourneys`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        authorization: `Basic ${config.obilet.token}`,
      },
      body: JSON.stringify({
        originId: Number(params.originId),
        destinationId: Number(params.destinationId),
        departureDate: params.date,
        currency: 'TL',
        language: 'tr-TR',
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Array<Record<string, unknown>> } | null;
    const rows = json?.data;
    if (!Array.isArray(rows) || rows.length === 0) return null;

    return rows.map((row, index) => {
      const partner = String(row['partner-name'] ?? row.partnerName ?? 'Firma');
      const partnerId = String(row['partner-id'] ?? row.partnerId ?? index);
      const journey = (row['journey'] ?? {}) as Record<string, unknown>;
      const dep = String(row['departure'] ?? journey['departure'] ?? '00:00');
      const arr = String(row['arrival'] ?? journey['arrival'] ?? '00:00');
      const price = Number(row['price'] ?? row['internet-price'] ?? 0) || 450;
      const available = Number(row['available-seats'] ?? row['availableSeats'] ?? 20);
      const total = Number(row['total-seats'] ?? row['totalSeats'] ?? 46);
      const sold = Number(row['sold-seats'] ?? 0) || Math.max(0, total - available);
      const departureAt = new Date(`${params.date}T${dep.padStart(5, '0')}:00+03:00`);
      const durationMinutes = Math.max(60, Math.round((new Date(`${params.date}T${arr.padStart(5, '0')}:00+03:00`).getTime() - departureAt.getTime()) / 60000));
      return {
        id: `live-${partnerId}-${dep.replace(':', '')}-${index}`,
        source: 'live' as TripSource,
        operator: {
          id: partnerId,
          name: partner,
          slug: partner.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          logo: `/obilet/ops/${partnerId}.png`,
          rating: 4.3,
          amenities: ['Wi-Fi', 'Prize'],
          layout: '2+2' as const,
        },
        origin: { id: origin.id, name: origin.name, station: String(row['origin-station'] ?? `${origin.name} Otogarı`) },
        destination: { id: destination.id, name: destination.name, station: String(row['destination-station'] ?? `${destination.name} Otogarı`) },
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
    });
  } catch (err) {
    console.error('[trips] live fetch failed', (err as Error).message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function seedTrips(params: SearchParams): Promise<TripDto[]> {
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

export async function searchTrips(params: SearchParams): Promise<{ trips: TripDto[]; source: TripSource; cachedAt: string }> {
  const cacheKey = tripCacheKey(params.originId, params.destinationId, params.date);
  const cached = await redis.get(cacheKey).catch(() => null);
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as { trips: TripDto[]; source: TripSource; cachedAt: string };
      return parsed;
    } catch {
      /* fall through */
    }
  }

  const live = await fetchLive(params);
  const trips = live ?? (await seedTrips(params));
  const payload = {
    trips,
    source: (live ? 'live' : 'seed') as TripSource,
    cachedAt: new Date().toISOString(),
  };

  // Only live results are cached for 24h; seeded rows follow DB price/seat edits.
  if (live) {
    await redis.set(cacheKey, JSON.stringify(payload), 'EX', config.obilet.cacheTtlSeconds).catch(() => undefined);
  } else {
    await redis.set(cacheKey, JSON.stringify(payload), 'EX', 60).catch(() => undefined);
  }
  return payload;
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

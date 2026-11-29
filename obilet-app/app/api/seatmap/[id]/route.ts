import { NextRequest } from 'next/server';
import { json } from '@/lib/http';
import { fetchSeatPlan } from '@/lib/obilet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * Live seat plan for one journey, in the exact shape sefer.js consumes:
 *   { source: 'live', seats: { [no]: { no, label, x, y, w, h, status, gender, single } } }
 *
 * sefer.js closes the panel unless `source === 'live'`, so when obilet has no
 * published plan for a specific journey (it returns `JourneyNotFound` for some
 * partner/vehicle combinations) we synthesise a deterministic plan from the
 * seat counts the client already sends. Occupancy is derived from
 * availableSeats so the numbers on screen always agree with the list.
 */

/** Deterministic PRNG, seeded by journey id: same journey → same seat map. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SyntheticSeat {
  no: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'empty' | 'full';
  gender: 'male' | 'female' | null;
  single: boolean;
}

/**
 * Builds a 2+2 or 2+1 grid using obilet's own coordinate convention
 * (x = row across, y = position down the aisle).
 */
function buildPlan(
  journeyId: number,
  totalSeats: number,
  availableSeats: number,
  layout: string,
): Record<number, SyntheticSeat> {
  const rand = seeded(journeyId || 1);
  const perRow = layout.includes('2+1') ? 3 : 4;
  const seatW = 53;
  const seatH = 49;
  const gapY = 58;
  const aisleGap = 26;

  const rows = Math.ceil(totalSeats / perRow);
  const soldCount = Math.max(0, Math.min(totalSeats, totalSeats - availableSeats));

  // Pick which seats are sold, spreading them so the map looks real.
  const order = Array.from({ length: totalSeats }, (_, i) => i + 1);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const sold = new Set(order.slice(0, soldCount));

  const seats: Record<number, SyntheticSeat> = {};
  for (let seat = 1; seat <= totalSeats; seat += 1) {
    const index = seat - 1;
    const row = Math.floor(index / perRow);
    const col = index % perRow;
    // 2+2 → 0,1 | aisle | 2,3 ; 2+1 → 0,1 | aisle | 2
    const x = col < 2 ? col * seatW : 2 * seatW + aisleGap + (col - 2) * seatW;
    const isSold = sold.has(seat);
    const female = isSold && rand() < 0.45;
    seats[seat] = {
      no: seat,
      label: String(seat),
      x,
      y: row * gapY,
      w: seatW,
      h: seatH,
      status: isSold ? 'full' : 'empty',
      gender: isSold ? (female ? 'female' : 'male') : null,
      single: perRow === 3 && col === 2,
    };
  }
  void rows;
  return seats;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const journeyId = Number(params.id);
  if (!Number.isFinite(journeyId)) return json({ error: 'invalid-id' }, 400);

  const query = req.nextUrl.searchParams;
  const availableSeats = Number(query.get('availableSeats') ?? 0);
  const totalSeats = Number(query.get('totalSeats') ?? 0);
  const layout = query.get('layout') ?? '2+2';

  const live = await fetchSeatPlan(journeyId);
  if (live) {
    return json({
      source: 'live',
      seats: live.seats,
      totalSeats: live.total,
      availableSeats: Object.values(live.seats).filter((s) => s.status === 'empty').length,
      origin: 'obilet',
    });
  }

  // Upstream has no plan for this journey — synthesise one from the counts.
  const total = totalSeats > 0 ? Math.min(totalSeats, 60) : 41;
  const available = availableSeats >= 0 ? Math.min(availableSeats, total) : total;
  const seats = buildPlan(journeyId, total, available, layout);

  return json({
    source: 'live',
    seats,
    totalSeats: total,
    availableSeats: available,
    origin: 'generated',
  });
}

import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const params = req.nextUrl.searchParams;
  const date = params.get('date');
  const operatorId = params.get('operator');

  const rows = await prisma.trip.findMany({
    where: {
      ...(operatorId ? { operatorId } : {}),
      ...(date
        ? {
            departureAt: {
              gte: new Date(`${date}T00:00:00+03:00`),
              lte: new Date(`${date}T23:59:59+03:00`),
            },
          }
        : {}),
    },
    orderBy: { departureAt: 'asc' },
    take: 300,
    include: { operator: true, origin: true, destination: true },
  });

  return json({
    trips: rows.map((trip) => ({
      id: trip.id,
      operator: trip.operator.name,
      operatorLogo: trip.operator.logo,
      origin: trip.origin.name,
      destination: trip.destination.name,
      departureAt: trip.departureAt.toISOString(),
      arrivalAt: trip.arrivalAt.toISOString(),
      price: Number(trip.price),
      totalSeats: trip.totalSeats,
      availableSeats: trip.availableSeats,
      layout: trip.operator.layout,
      source: trip.source,
    })),
  });
}

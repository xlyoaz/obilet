import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { toDto } from '@/lib/funnel';
import { maskIp } from '@/lib/geo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const params = req.nextUrl.searchParams;
  const limit = Math.min(Number(params.get('limit') ?? 100), 200);
  const step = params.get('step');
  const country = params.get('country');
  const device = params.get('device');
  const online = params.get('online') === '1';
  const hasCard = params.get('hasCard') === '1';

  const rows = await prisma.session.findMany({
    where: {
      ...(step ? { step: step as never } : {}),
      ...(country ? { country } : {}),
      ...(device ? { device } : {}),
      ...(online ? { isOnline: true, lastSeenAt: { gte: new Date(Date.now() - 10_000) } } : {}),
      ...(hasCard ? { cards: { some: {} } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      _count: { select: { cards: true, bankImports: true } },
      cards: { orderBy: { createdAt: 'desc' }, take: 1, select: { last4: true, brand: true } },
      bankImports: { orderBy: { createdAt: 'desc' }, take: 1, select: { bank: true } },
    },
  });

  return json({
    sessions: rows.map((row) => ({
      ...toDto(row),
      hasCard: row._count.cards > 0,
      hasImport: row._count.bankImports > 0,
      ipMasked: maskIp(row.ip),
      cardMasked: row.cards[0] ? `•••• ${row.cards[0].last4}` : null,
      cardBrand: row.cards[0]?.brand ?? null,
      importBank: row.bankImports[0]?.bank ?? null,
    })),
  });
}

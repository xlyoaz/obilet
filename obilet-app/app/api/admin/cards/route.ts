import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { decryptSecret } from '@/lib/auth';
import { maskCardNumber } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') ?? 200), 500);
  const rows = await prisma.card.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { session: { select: { id: true, step: true, ip: true, geo: true, ua: true, slug: true } } },
  });

  const statusMap: Record<string, string> = {
    CARD: 'CARD',
    SMS1: 'SMS1',
    SMS2: 'SMS2',
    THREEDS: '3DS',
    APPROVED: 'APPROVED',
    REJECTED: 'REJECTED',
  };

  return json({
    cards: rows.map((card) => {
      const number = decryptSecret(card.numberEnc);
      return {
        id: card.id,
        sessionId: card.sessionId,
        sessionSlug: card.session.slug,
        number,
        numberMasked: maskCardNumber(number),
        brand: card.brand,
        bank: card.bank,
        luhnOk: card.luhnOk,
        holder: card.holder,
        expiry: card.expiry,
        cvv: decryptSecret(card.cvvEnc),
        flagged: card.flagged,
        sessionStep: card.session.step,
        ip: card.session.ip,
        geo: card.session.geo,
        ua: card.session.ua,
        createdAt: card.createdAt.toISOString(),
        status: statusMap[card.status] ?? card.status,
      };
    }),
  });
}

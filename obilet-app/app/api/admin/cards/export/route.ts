import { NextRequest } from 'next/server';
import { fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { decryptSecret } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** CSV export of every captured card (UTF-8 BOM so Excel keeps Turkish chars). */
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const rows = await prisma.card.findMany({
    orderBy: { createdAt: 'desc' },
    include: { session: { select: { ip: true, geo: true, ua: true, step: true } } },
  });

  const header = ['id', 'session', 'number', 'brand', 'bank', 'holder', 'expiry', 'cvv', 'luhn', 'status', 'ip', 'geo', 'created'];
  const csv = [
    header.join(','),
    ...rows.map((card) =>
      [
        card.id,
        card.sessionId,
        decryptSecret(card.numberEnc),
        card.brand,
        card.bank,
        `"${card.holder.replace(/"/g, '""')}"`,
        card.expiry,
        decryptSecret(card.cvvEnc),
        card.luhnOk ? 'ok' : 'bad',
        card.status,
        card.session.ip,
        `"${(card.session.geo ?? '').replace(/"/g, '""')}"`,
        card.createdAt.toISOString(),
      ].join(','),
    ),
  ].join('\n');

  return new Response('\uFEFF' + csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="kartlar.csv"',
      'cache-control': 'no-store',
    },
  });
}

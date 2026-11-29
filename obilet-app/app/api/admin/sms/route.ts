import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const rows = await prisma.smsLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: { session: { select: { slug: true } } },
  });

  return json({
    sms: rows.map((row) => ({
      id: row.id,
      sessionId: row.sessionId,
      sessionSlug: row.session.slug,
      direction: row.direction,
      phone: row.phone,
      text: row.text,
      attempt: row.attempt,
      verdict: row.verdict,
      status: row.status,
      error: row.error,
      createdAt: row.createdAt.toISOString(),
    })),
  });
}

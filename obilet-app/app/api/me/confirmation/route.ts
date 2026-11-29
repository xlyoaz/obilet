import { NextRequest } from 'next/server';
import { json, fail, requireVisitor } from '@/lib/http';
import { prisma } from '@/lib/db';
import { buildState } from '@/lib/funnel';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Final confirmation payload used by /biletiniz-alinmistir. */
export async function GET(req: NextRequest) {
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const [order, state] = await Promise.all([
    prisma.order.findFirst({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' } }),
    buildState(session.id),
  ]);
  if (!order) return fail(404, 'not_found', messages.done.subtitle);

  return json({
    order: {
      id: order.id,
      pnr: order.pnr,
      total: Number(order.amount),
      seats: order.seats,
      passengerName: order.passengerName,
      email: order.email,
      phone: order.phone,
      createdAt: order.createdAt.toISOString(),
      status: order.status,
    },
    draft: state?.draft ?? {},
  });
}

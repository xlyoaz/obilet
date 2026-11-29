import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor, touch } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Presence heartbeat: keeps the admin "online" dot green for ≤10s. */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');
  await touch(session.id);
  return json({ ok: true, serverTime: new Date().toISOString() });
}

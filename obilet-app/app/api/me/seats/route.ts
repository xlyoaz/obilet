import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor } from '@/lib/http';
import { saveSeats } from '@/lib/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await saveSeats(session.id, body.seats);
  if ('status' in result && result.status) {
    return fail(result.status, 'validation', String(result.error), [
      { field: String(result.field ?? 'seats'), message: String(result.error) },
    ]);
  }
  return json({ ok: true });
}

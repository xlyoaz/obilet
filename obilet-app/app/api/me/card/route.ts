import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor } from '@/lib/http';
import { submitCard } from '@/lib/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await submitCard(session.id, body);
  if ('status' in result && result.status) {
    return fail(result.status, 'validation', String(result.error), result.fields ?? undefined);
  }
  return json({ ok: true });
}

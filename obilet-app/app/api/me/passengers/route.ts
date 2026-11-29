import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor } from '@/lib/http';
import { savePassengers } from '@/lib/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await savePassengers(session.id, body);
  if ('status' in result && result.status) {
    // Always ship a field array so the client can highlight the exact input.
    const fields = 'fields' in result && result.fields ? result.fields : [{ field: String(result.field ?? 'form'), message: String(result.error) }];
    return fail(result.status, 'validation', String(result.error), fields);
  }
  return json({ ok: true });
}

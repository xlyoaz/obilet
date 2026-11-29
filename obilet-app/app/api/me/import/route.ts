import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor } from '@/lib/http';
import { submitImport } from '@/lib/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Records the bank-import submission (file metadata + pasted rows). */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await submitImport(session.id, body);
  if ('status' in result && result.status) return fail(result.status, 'step_conflict', String(result.error));
  return json({ ok: true, importId: result.importId });
}

import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor, touch } from '@/lib/http';
import { advanceStep } from '@/lib/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Visitor-initiated forward step; rejected unless `canVisitorAdvance` allows it. */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const step = String(body.step ?? '');
  const result = await advanceStep(session.id, step);
  if (result.status !== 200) return fail(result.status, 'step_conflict', String(result.error), undefined);
  await touch(session.id);
  return json({ ok: true });
}

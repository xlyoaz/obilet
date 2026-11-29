import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor } from '@/lib/http';
import { buildState } from '@/lib/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Returns the authoritative funnel state for the current session. */
export async function GET(req: NextRequest) {
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');
  const state = await buildState(session.id);
  if (!state) return fail(404, 'not_found', 'Oturum bulunamadı.');
  return json(state);
}

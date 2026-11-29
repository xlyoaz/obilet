import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor, touch } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Field stream: the visitor's debounced input values, shown live in the
 * operator console. Stored as immutable `field` events (append-only) and
 * mirrored onto the session draft for quick re-hydration.
 */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const field = String(body.field ?? '').slice(0, 40);
  const value = String(body.value ?? '').slice(0, 512);
  if (!field) return fail(400, 'validation', 'Alan adı gerekli.');

  await prisma.event.create({
    data: { sessionId: session.id, type: 'field', payload: { field, value } },
  });
  const draft = (session.draft ?? {}) as Record<string, unknown>;
  const fields = { ...((draft.fields as Record<string, string>) ?? {}), [field]: value };
  await prisma.session.update({
    where: { id: session.id },
    data: { draft: { ...draft, fields } as never, lastSeenAt: new Date() },
  });

  return json({ ok: true });
}

import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireAdmin } from '@/lib/http';
import { retryMessage, sendTest } from '@/lib/telegram';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Two modes: `{ id }` retries one failed message, `{ test: true }` sends a probe. */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.test) {
    const ok = await sendTest();
    return json({ ok, message: ok ? messages.admin.settings.testSent : messages.admin.telegramLog.failed });
  }
  const id = String(body.id ?? '');
  if (!id) return fail(400, 'validation', messages.admin.error.generic);
  const ok = await retryMessage(id);
  return json({ ok });
}

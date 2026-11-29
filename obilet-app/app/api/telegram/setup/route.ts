import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireAdmin } from '@/lib/http';
import { deleteWebhook, setWebhook, telegramEnabled, telegramStatus } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Registers the Telegram webhook with the current deployment URL. */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');
  if (!telegramEnabled()) return fail(400, 'telegram', 'TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID tanımlı değil.');

  const body = (await req.json().catch(() => ({}))) as { url?: string };
  const origin = body.url || req.nextUrl.origin;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const result = await setWebhook(`${origin}/api/telegram/webhook${secret ? `?s=${encodeURIComponent(secret)}` : ''}`);
  return json({ ok: result.ok, description: result.description, url: `${origin}/api/telegram/webhook`, status: telegramStatus() });
}

export async function DELETE(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');
  const result = await deleteWebhook();
  return json(result);
}

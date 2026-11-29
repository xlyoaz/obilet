import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { telegramEnabled } from '@/lib/telegram';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');
  const rows = await prisma.setting.findMany();
  const map = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const chatId = process.env.TELEGRAM_CHAT_ID || '';
  return json({
    settings: map,
    telegram: { enabled: telegramEnabled(), chatId: chatId ? `${chatId.slice(0, 6)}…` : '', queue: 0 },
  });
}

export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const patch = (body.settings ?? {}) as Record<string, unknown>;
  for (const [key, value] of Object.entries(patch)) {
    await prisma.setting.upsert({
      where: { key },
      update: { value: String(value).slice(0, 500) },
      create: { key, value: String(value).slice(0, 500) },
    });
  }
  return json({ ok: true, message: messages.admin.settings.saved });
}

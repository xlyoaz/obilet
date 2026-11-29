import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { telegramStatus } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const rows = await prisma.telegramMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });

  return json({
    messages: rows.map((row) => ({
      id: row.id,
      sessionId: row.sessionId,
      direction: row.direction,
      chatId: row.chatId,
      topicId: row.topicId,
      text: row.text,
      button: row.button,
      status: row.status,
      error: row.error,
      createdAt: row.createdAt.toISOString(),
      sentAt: row.sentAt?.toISOString() ?? null,
    })),
    status: telegramStatus(),
  });
}

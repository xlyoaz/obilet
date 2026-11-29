import { NextRequest } from 'next/server';
import { json } from '@/lib/http';
import { applyOperatorAction } from '@/lib/funnel';
import { answerCallback, editMessage, ensureTopic } from '@/lib/telegram';
import { prisma } from '@/lib/db';
import { messages, trDateTime } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Telegram webhook. Vercel has no polling loop, so the bot is webhook-driven:
 *   POST /api/telegram/webhook
 * Register once with /api/telegram/setup.
 *
 * Callbacks are idempotent: the source message is edited with the operator's
 * name + timestamp, so a second press on a stale keyboard is detectably last.
 * Ack happens before the state machine runs (Telegram's 1s budget).
 */

const BUTTON_LABELS: Record<string, string> = {
  'send-sms': messages.telegram.buttons.sendSms,
  'bad-card': messages.telegram.buttons.badCard,
  'sms1-ok': messages.telegram.buttons.sms1Ok,
  'sms1-bad': messages.telegram.buttons.sms1Bad,
  resend: messages.telegram.buttons.resend,
  'sms2-ok': messages.telegram.buttons.sms2Ok,
  'sms2-bad': messages.telegram.buttons.sms2Bad,
  approve: messages.telegram.buttons.approve,
  reject: messages.telegram.buttons.reject,
  continue: messages.telegram.buttons.continue,
  retry: messages.telegram.buttons.retry,
};

interface TgUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat: { id: number };
    message_thread_id?: number;
    from?: { first_name?: string; username?: string };
  };
  callback_query?: {
    id: string;
    data?: string;
    from: { first_name?: string; username?: string };
    message?: { message_id: number; text?: string; chat: { id: number } };
  };
}

function operatorName(from?: { first_name?: string; username?: string }): string {
  if (!from) return 'Operatör';
  return from.username ? `@${from.username}` : from.first_name || 'Operatör';
}

export async function POST(req: NextRequest) {
  // Telegram sends the secret header when configured via setWebhook.
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (expected && req.headers.get('x-telegram-bot-api-secret-token') !== expected) {
    return json({ ok: false }, 401);
  }

  const update = (await req.json().catch(() => null)) as TgUpdate | null;
  if (!update) return json({ ok: true });

  if (update.callback_query) {
    const cb = update.callback_query;
    const match = /^s:([a-z0-9]+):([a-z0-9-]+)$/.exec(cb.data ?? '');
    if (!match) {
      await answerCallback(cb.id, 'Bilinmeyen işlem');
      return json({ ok: true });
    }
    const [, sessionId, action] = match;
    const who = operatorName(cb.from);
    const label = BUTTON_LABELS[action] ?? action;

    // Ack in well under a second, before any DB work.
    await answerCallback(cb.id, `✅ ${label} · ${who}`);

    await prisma.telegramMessage
      .create({
        data: {
          sessionId,
          direction: 'IN',
          chatId: String(cb.message?.chat.id ?? process.env.TELEGRAM_CHAT_ID ?? ''),
          text: cb.data ?? '',
          button: action,
          status: 'SENT',
          sentAt: new Date(),
        },
      })
      .catch(() => undefined);

    const result = await applyOperatorAction({ sessionId, action, operator: who });

    if (cb.message) {
      const suffix = `\n\n<b>${label}</b>` + `\n— ${who} · ${trDateTime(new Date())}`;
      await editMessage(String(cb.message.chat.id), cb.message.message_id, `${cb.message.text ?? ''}${suffix}`);
    }

    return json({ ok: true, step: result.step });
  }

  const message = update.message;
  if (!message?.text) return json({ ok: true });

  const text = message.text.trim();
  await prisma.telegramMessage
    .create({
      data: {
        sessionId: null,
        direction: 'IN',
        chatId: String(message.chat.id),
        topicId: message.message_thread_id ?? undefined,
        text,
        status: 'SENT',
        sentAt: new Date(),
      },
    })
    .catch(() => undefined);

  if (text === '/durum') {
    const [online, today, cards] = await Promise.all([
      prisma.session.count({ where: { isOnline: true, lastSeenAt: { gte: new Date(Date.now() - 10_000) } } }),
      prisma.session.count({ where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      prisma.card.count({ where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
    ]);
    const { sendTest } = await import('@/lib/telegram');
    void sendTest;
    await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: message.chat.id,
        message_thread_id: message.message_thread_id,
        text: `📊 <b>Durum</b>\nOnline: ${online}\nBugün: ${today} oturum · ${cards} kart`,
        parse_mode: 'HTML',
      }),
    }).catch(() => undefined);
  }

  if (text.startsWith('/start')) {
    await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: message.chat.id,
        text: '👋 <b>Obilet Ops</b>\nHer oturum için ayrı bir konu açılır; kart yakalandığında butonlar buraya düşer.',
        parse_mode: 'HTML',
      }),
    }).catch(() => undefined);
  }

  return json({ ok: true });
}

/** Lets a session topic be created eagerly (admin "follow" button). */
export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { sessionId?: string };
  if (!body.sessionId) return json({ ok: false }, 400);
  const session = await prisma.session.findUnique({ where: { id: body.sessionId } });
  if (!session) return json({ ok: false }, 404);
  const topic = await ensureTopic(session);
  return json({ ok: Boolean(topic), topic });
}

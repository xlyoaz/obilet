import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireAdmin } from '@/lib/http';
import { applyOperatorAction, forceStep, buildState } from '@/lib/funnel';
import { notifyTerminal } from '@/lib/telegram';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Single entry point for every operator action (approve, reject, kill,
 * bad-card, continue, sms, verdicts, forced step). The Telegram bot calls the
 * same `applyOperatorAction`, so both channels behave identically.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? '');

  // Screen switcher goes through the force-step guard.
  if (action === 'step') {
    const result = await forceStep(params.id, String(body.step ?? ''));
    if (result.status !== 200) return fail(result.status, 'invalid_step', String(result.error));
    const state = await buildState(params.id);
    return json({ ok: true, state });
  }

  const result = await applyOperatorAction({
    sessionId: params.id,
    action,
    operator: admin.name,
    smsText: body.text ? String(body.text) : undefined,
  });
  if (!result.ok) return fail(400, 'invalid_action', result.error ?? 'error');

  const session = await prisma.session.findUnique({ where: { id: params.id } });
  if (session && (action === 'approve' || action === 'reject' || action === 'kill')) {
    await notifyTerminal(session, action === 'approve' ? 'done' : action === 'reject' ? 'failed' : 'killed', admin.name);
  }

  const state = await buildState(params.id);
  return json({ ok: true, step: result.step, remaining: result.remaining, code: result.code, state });
}

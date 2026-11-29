import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor, touch } from '@/lib/http';
import { verifyOtp } from '@/lib/funnel';
import { isValidOtp, messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Visitor-side check of the OTP boxes (operator verdict is still authoritative). */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');
  if (session.step !== 'SMS1' && session.step !== 'SMS2') {
    return fail(409, 'step_conflict', 'Kod bu adımda girilemez.');
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(body.code ?? '').replace(/\D/g, '').slice(0, 6);
  if (!isValidOtp(code)) {
    return fail(400, 'validation', messages.validation.otpInvalid, [
      { field: 'code', message: messages.validation.otpInvalid },
    ]);
  }

  const result = await verifyOtp(session.id, code);
  await touch(session.id);
  return json({ otpResult: result.ok ? 'OK' : 'BAD', expired: result.expired, attempt: result.attempt });
}

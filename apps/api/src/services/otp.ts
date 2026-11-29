import { prisma } from '../db';
import { addEvent, readDraft } from './session';
import { generateOtp } from './crypto';
import { redis, otpKey } from '../redis';
import { config } from '../config';
import { notifySmsSent } from './telegram';

/** Generates a 6-digit OTP, stores it with a TTL and writes the outbound SMS log. */
export async function generateAndStoreOtp(sessionId: string, attempt: number): Promise<string> {
  const code = generateOtp();
  await redis.set(otpKey(sessionId), code, 'PX', config.smsCodeTtlMs);
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) return code;

  const draft = readDraft(session);
  const phone = (draft.passengers as { phone?: string } | null)?.phone ?? '';
  const text = `Obilet doğrulama kodunuz: ${code}`;

  await prisma.smsLog.create({
    data: {
      sessionId,
      direction: 'OUT',
      phone,
      text,
      attempt,
      code,
      status: 'SENT',
      sentAt: new Date(),
    },
  });
  await addEvent(sessionId, 'otp_sent', { attempt });
  void notifySmsSent({ session, phone, attempt: attempt === 2 ? 2 : 1, text });
  return code;
}

export async function verifyOtp(sessionId: string, code: string): Promise<'OK' | 'BAD'> {
  const expected = await redis.get(otpKey(sessionId));
  return expected && expected === code ? 'OK' : 'BAD';
}

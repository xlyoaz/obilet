import type { OperatorCommand, Step } from '@obilet/shared';
import { prisma } from '../db';
import { bus, fanout, sendToVisitor, toSessionDto } from './realtime';
import { CHANNELS } from '../redis';
import { addEvent, readDraft, setStep } from './session';
import { generateAndStoreOtp } from './otp';
import { notifyDone, notifyFailed, notifyKilled } from './telegram';
import { completeOrder } from './orders';

interface CommandEvent {
  sessionId: string;
  command: OperatorCommand;
  operator: string;
  action: string;
}

/**
 * One listener for every operator command, regardless of origin (Telegram or
 * admin panel). Keeping the state machine here means both channels can never
 * diverge in behaviour.
 */
export function installCommandBus(): void {
  bus.on('command', async (event: CommandEvent) => {
    const { sessionId, command, operator } = event;
    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) return;

    const publish = async (step: Step) => {
      const fresh = await prisma.session.findUnique({ where: { id: sessionId } });
      if (fresh) await fanout(CHANNELS.sessionUpdate, toSessionDto(fresh));
      return fresh;
    };

    if (command.kind === 'sms-sent') {
      const attempt = command.attempt;
      const code = await generateAndStoreOtp(sessionId, attempt);
      const target: Step = attempt === 2 ? 'SMS2' : 'SMS1';
      const fresh = await setStep(sessionId, target, `operator-sms:${operator}`, { attempts: attempt });
      const draft = readDraft(session);
      const phone = (draft.passengers as { phone?: string } | null)?.phone ?? '';
      const text = command.text || `Obilet doğrulama kodunuz: ${code}`;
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
      sendToVisitor(sessionId, {
        t: 'command',
        sessionId,
        command: { kind: 'sms-sent', attempt: attempt === 2 ? 2 : 1, text },
      });
      await fanout(CHANNELS.sessionUpdate, toSessionDto(fresh));
      return;
    }

    if (command.kind === 'verdict' && command.verdict === 'ok') {
      const next: Step = command.attempt === 1 ? 'SMS2' : 'THREEDS';
      await setStep(sessionId, next, `operator-verdict-ok:${operator}`, { attempts: command.attempt });
      await publish(next);
      return;
    }

    if (command.kind === 'verdict' && command.verdict === 'bad') {
      await addEvent(sessionId, 'otp_verdict', {
        attempt: command.attempt,
        verdict: 'bad',
        remaining: command.remaining,
      });
      if (command.remaining === 0) {
        await setStep(sessionId, 'PAYMENT', `operator-verdict-bad-final:${operator}`, {
          attempts: command.attempt,
        });
        await publish('PAYMENT');
      }
      return;
    }

    if (command.kind === 'bad-card') {
      await setStep(sessionId, 'PAYMENT', `operator-bad-card:${operator}`, { attempts: 0 });
      await publish('PAYMENT');
      return;
    }

    if (command.kind === 'approve') {
      await completeOrder(session, true);
      const fresh = await setStep(sessionId, 'DONE', `operator-approve:${operator}`);
      await notifyDone(fresh, operator);
      await fanout(CHANNELS.sessionUpdate, toSessionDto(fresh));
      return;
    }

    if (command.kind === 'reject') {
      await completeOrder(session, false);
      const fresh = await setStep(sessionId, 'FAILED', `operator-reject:${operator}`);
      await notifyFailed(fresh, operator);
      await fanout(CHANNELS.sessionUpdate, toSessionDto(fresh));
      return;
    }

    if (command.kind === 'kill') {
      const fresh = await setStep(sessionId, 'ABANDONED', `operator-kill:${operator}`, { isOnline: false });
      await notifyKilled(fresh, operator);
      await fanout(CHANNELS.sessionUpdate, toSessionDto(fresh));
      return;
    }

    if (command.kind === 'step') {
      const fresh = await setStep(sessionId, command.step, `operator-step:${operator}`);
      await fanout(CHANNELS.sessionUpdate, toSessionDto(fresh));
    }
  });
}

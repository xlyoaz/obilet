'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, messages } from '@/lib/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader, stepTitle } from '@/components/SiteHeader';
import { ToastHost, useCountdown } from '@/components/ToastHost';

const CODE_LENGTH = 6;

export function SmsView() {
  const router = useRouter();
  const { state, notify, emitField, refresh, onCommand } = useFunnel();
  const step = state?.session.step;
  const isSecond = step === 'SMS2';
  const attempts = state?.session.attempts ?? 0;
  const remaining = state?.otp.remainingAttempts ?? 2;
  const phone = (state?.draft?.passengers as { phone?: string } | null)?.phone ?? '';

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [resendAt, setResendAt] = useState(0);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const { mm, ss, expired } = useCountdown(180);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, [step]);

  // Operator commands drive the screen; react immediately.
  useEffect(
    () =>
      onCommand((command) => {
        if (command.kind === 'sms-sent') {
          setDigits(Array(CODE_LENGTH).fill(''));
          setError(null);
          setWaiting(true);
          setResendAt(0);
          notify(messages.sms.sentToast);
          inputs.current[0]?.focus();
        }
        if (command.kind === 'verdict' && command.verdict === 'bad') {
          setError(messages.validation.otpWrong);
          setShake(true);
          setDigits(Array(CODE_LENGTH).fill(''));
          setTimeout(() => setShake(false), 400);
          inputs.current[0]?.focus();
        }
        if (command.kind === 'verdict' && command.verdict === 'ok') {
          setWaiting(false);
          setError(null);
        }
        if (command.kind === 'bad-card') {
          router.push('/odeme');
        }
      }),
    [notify, onCommand, router],
  );

  const code = digits.join('');

  const setDigit = useCallback(
    (index: number, value: string) => {
      const clean = value.replace(/\D/g, '');
      setError(null);
      if (clean.length > 1) {
        const spread = clean.slice(0, CODE_LENGTH).split('');
        const next = [...digits];
        spread.forEach((d, i) => {
          if (index + i < CODE_LENGTH) next[index + i] = d;
        });
        setDigits(next);
        const focusIndex = Math.min(index + spread.length, CODE_LENGTH - 1);
        inputs.current[focusIndex]?.focus();
        return;
      }
      setDigits((current) => {
        const next = [...current];
        next[index] = clean;
        return next;
      });
      if (clean && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
    },
    [digits],
  );

  const onKeyDown = useCallback(
    (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Backspace' && !digits[index] && index > 0) {
        inputs.current[index - 1]?.focus();
      }
      if (event.key === 'ArrowLeft' && index > 0) inputs.current[index - 1]?.focus();
      if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
      if (event.key === 'Enter' && code.length === CODE_LENGTH) void verify();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [code, digits],
  );

  const verify = useCallback(async () => {
    if (code.length !== CODE_LENGTH) {
      setError(messages.validation.otpRequired);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload = await api<{ otpResult?: 'OK' | 'BAD' }>('/me/otp', {
        method: 'POST',
        body: { code },
      });
      emitField(`otp${isSecond ? 2 : 1}`, code);
      if (payload.otpResult === 'BAD') {
        setError(messages.validation.otpWrong);
        setShake(true);
        setDigits(Array(CODE_LENGTH).fill(''));
        setTimeout(() => setShake(false), 400);
        inputs.current[0]?.focus();
      } else {
        await refresh();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }, [code, emitField, isSecond, refresh]);

  const resend = useCallback(() => {
    setResendAt(Date.now());
    notify(messages.sms.sentToast);
    setDigits(Array(CODE_LENGTH).fill(''));
    setError(null);
  }, [notify]);

  const title = isSecond ? messages.sms.titleSecond : messages.sms.title;
  const body = isSecond
    ? messages.sms.body2
    : format(messages.sms.body1, { phone: phone || messages.common.unknown });

  const canSubmit = code.length === CODE_LENGTH && !submitting;

  const filled = useMemo(() => digits.filter(Boolean).length, [digits]);

  return (
    <>
      <SiteHeader stepLabel={stepTitle(isSecond ? 'SMS2' : 'SMS1')} showBack onBack={() => router.push('/odeme')} />
      <main className="obsms">
        <div className="obsms__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
            <path d="M10.5 18.5h3" strokeLinecap="round" />
          </svg>
        </div>
        <h1 className="obsms__title">{title}</h1>
        <p className="obsms__body">{body}</p>

        <div className="obsms__card">
          <div className="obsms__label">{messages.sms.codeLabel}</div>
          <div className="obsms__boxes" role="group" aria-label={messages.sms.codeLabel}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputs.current[index] = el;
                }}
                className={`obsms__box${error || shake ? ' obsms__box--error' : ''}`}
                inputMode="numeric"
                data-mask
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength={CODE_LENGTH}
                value={digit}
                aria-label={`${messages.sms.codeLabel} ${index + 1}`}
                onChange={(event) => setDigit(index, event.target.value)}
                onKeyDown={(event) => onKeyDown(index, event)}
                onPaste={(event) => {
                  event.preventDefault();
                  setDigit(0, event.clipboardData.getData('text'));
                }}
              />
            ))}
          </div>

          {error && (
            <div className="obsms__err" role="alert">
              {error}
              {remaining > 0 && (
                <>
                  <br />
                  {format(messages.sms.remaining, { n: remaining })}
                </>
              )}
            </div>
          )}

          <div className="obsms__meta">
            <span className="obsms__countdown">
              {expired ? messages.sms.expired : format(messages.sms.countdown, { mm, ss })}
            </span>
            <button type="button" className="obsms__resend" onClick={resend} disabled={Date.now() - resendAt < 30000}>
              {messages.sms.resend}
            </button>
          </div>

          <button type="button" className="obsms__submit" disabled={!canSubmit} onClick={() => void verify()}>
            {submitting ? <span className="ob-spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> : messages.sms.verify}
          </button>

          {waiting && (
            <div className="obsms__waiting">
              <span className="ob-spinner" style={{ width: 13, height: 13, borderWidth: 2 }} />
              {filled === CODE_LENGTH ? messages.sms.submitted : messages.sms.locked}
            </div>
          )}

          <div className="obsms__info">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8h.01M11 12h1v4h1" strokeLinecap="round" />
            </svg>
            <span>{messages.sms.info}</span>
          </div>
        </div>

        <p style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--ob-muted)', marginTop: 16 }}>
          {isSecond ? messages.sms.secondAttempt : `${messages.sms.title} · ${attempts + 1}. deneme`}
        </p>
      </main>
      <ToastHost />
    </>
  );
}

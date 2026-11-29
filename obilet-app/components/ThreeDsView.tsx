'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { messages, trCurrency, type TripDto } from '@/lib/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { ToastHost } from '@/components/ToastHost';
import { ObiletLogo } from '@/components/ObiletLogo';

const BANK_COLORS: Record<string, string> = {
  'Ziraat Bankası': '#C8102E',
  'İş Bankası': '#0B3C7D',
  'Garanti BBVA': '#00A94F',
  'Yapı Kredi': '#0033A0',
  Akbank: '#E30613',
  QNB: '#4A0080',
  Halkbank: '#0055A5',
  Vakıfbank: '#F5B000',
  DenizBank: '#004A99',
  TEB: '#0C2E52',
  'Enpara.com': '#00A0E3',
  Papara: '#5B15CF',
};

const OTP_LENGTH = 6;

export function ThreeDsView() {
  const router = useRouter();
  const { state, emitField, onCommand } = useFunnel();
  const trip = state?.draft?.trip as TripDto | null | undefined;
  const seats = state?.draft?.seats ?? [];
  const card = state?.draft?.card as
    | { holder?: string; number?: string; expiry?: string }
    | null
    | undefined;
  const bankName = state?.threeDs?.bank ?? 'Banka';
  // The banner is always obilet's own red: obilet is the merchant here, the
  // bank is only named alongside it (the reference tints it with the shop).
  const bankColor = 'var(--ob-red)';

  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(state?.session.step === 'THREEDS');

  const digits = (card?.number ?? '').replace(/\D/g, '');
  const masked =
    digits.length >= 10
      ? `${digits.slice(0, 4)} ${digits.slice(4, 6)}** **** ${digits.slice(-4)}`
      : '•••• ••** **** ••••';
  const total = trip ? Math.round(trip.price * Math.max(1, seats.length) * 100) / 100 : 0;

  // A statement needs a stable reference; the OTP is a one-shot value, so the
  // order reference is derived from the same session the funnel already holds.
  const reference = (state?.session.id ?? '').slice(-8).toUpperCase();
  const amountLine = seats.length > 1 ? `${seats.length} × ${trCurrency(trip?.price ?? 0)}` : null;

  useEffect(
    () =>
      onCommand((command) => {
        if (command.kind === 'approve') {
          router.push('/biletiniz-alinmistir');
        }
        if (command.kind === 'reject') {
          router.push('/odeme/hata');
        }
      }),
    [onCommand, router],
  );

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (password.length !== OTP_LENGTH) {
        setError(messages.validation.otpInvalid);
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await api('/me/three-ds', { method: 'POST', body: { password } });
        emitField('threeDsPassword', password);
        setWaiting(true);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [emitField, password],
  );

  return (
    <>
      <div className="obtds">
        <div className="obtds__shell">
          <div className="obtds__bankbar" style={{ background: bankColor }}>
            <div className="obtds__brand">
              <span className="obtds__brandlogo">
                <ObiletLogo height={15} />
              </span>
              <span className="obtds__brandbank">{bankName}</span>
            </div>
            <span className="obtds__secure">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="5" y="10" width="14" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              3D Secure
            </span>
          </div>

          <div className="obtds__body">
            <h1 className="obtds__title">{messages.threeDs.title}</h1>

            <div className="obtds__strip">
              <span className="obtds__stripmark">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                </svg>
                {messages.threeDs.accountLabel}
              </span>
              <span className="obtds__stripnum">{masked}</span>
            </div>

            <div className="obtds__meta">
              <b>{messages.threeDs.accountLine}</b>
              {messages.threeDs.dateLabel}
            </div>

            <div className="obtds__kv obtds__kv--amount">
              <span>{messages.threeDs.amountLine}</span>
              <span>{trCurrency(total)}</span>
            </div>
            {amountLine && (
              <div className="obtds__kv">
                <span>Koltuk</span>
                <span>{amountLine}</span>
              </div>
            )}
            <div className="obtds__kv">
              <span>Sefer</span>
              <span>
                {trip?.origin.name} → {trip?.destination.name}
              </span>
            </div>
            <div className="obtds__kv obtds__kv--ref">
              <span>{messages.threeDs.refPrefix}</span>
              <span>{reference || '—'}</span>
            </div>
            <button type="button" className="obtds__other">
              {messages.threeDs.lastMoves}
            </button>

            <div className="obtds__provider">
              <span className="obtds__providerlogo" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2.5 2.5 0 0 0 0-6Z" fill="#fff" opacity="0.9" />
                  <path d="M14 8v8" stroke="var(--ob-red)" strokeWidth="1.6" strokeDasharray="2 2" />
                  <path d="M7 10h4M7 13h4" stroke="var(--ob-red)" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </span>
              <div className="obtds__providerbody">
                <div className="obtds__providername">
                  {messages.threeDs.providerName} · {messages.threeDs.merchantSuffix}
                </div>
                <span
                  dangerouslySetInnerHTML={{ __html: messages.threeDs.providerBody }}
                />
              </div>
            </div>

            <div className="obtds__otptitle">{messages.threeDs.otpTitle}</div>
            <div className="obtds__helpbox">
              <span dangerouslySetInnerHTML={{ __html: messages.threeDs.otpHelp }} />
            </div>

            <form onSubmit={submit} noValidate>
              <div className="obtds__field">
                <label htmlFor="tds-password">{messages.threeDs.otpLabel}</label>
                <input
                  id="tds-password"
                  type="password"
                  inputMode="numeric"
                  maxLength={OTP_LENGTH}
                  autoComplete="one-time-code"
                  data-private
                  placeholder={messages.threeDs.passwordPlaceholder}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH));
                    emitField('threeDsPassword', event.target.value);
                  }}
                />
              </div>

              {error && <div className="obtds__error">{error}</div>}

              <button
                type="submit"
                className="obtds__submit"
                disabled={busy || password.length !== OTP_LENGTH}
              >
                {busy ? (
                  <span className="ob-spinner" style={{ width: 15, height: 15, borderWidth: 2 }} />
                ) : (
                  messages.threeDs.approve
                )}
              </button>
            </form>

            <button type="button" className="obtds__cancel" onClick={() => router.push('/odeme')}>
              {messages.threeDs.cancel}
            </button>

            {waiting && (
              <div className="obtds__waiting">
                <span className="ob-spinner" style={{ width: 12, height: 12, borderWidth: 2 }} />
                {messages.threeDs.waiting}
              </div>
            )}

            <p className="obtds__help">{messages.threeDs.help}</p>
          </div>
        </div>

        <p className="obtds__footer">
          Bu işlem {bankName} güvenli ödeme altyapısı tarafından korunmaktadır. Şifreniz hiçbir
          zaman OBILET sunucularında saklanmaz.
        </p>
      </div>
      <ToastHost />
    </>
  );
}

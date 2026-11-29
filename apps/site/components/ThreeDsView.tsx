'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { messages, trCurrency, type TripDto } from '@obilet/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { ToastHost } from '@/components/ToastHost';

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

export function ThreeDsView() {
  const router = useRouter();
  const { state, notify, emitField, onCommand } = useFunnel();
  const trip = state?.draft?.trip as TripDto | null | undefined;
  const seats = state?.draft?.seats ?? [];
  const card = state?.draft?.card as { holder?: string; number?: string; expiry?: string } | null | undefined;
  const bankName = state?.threeDs?.bank ?? 'Banka';
  const bankColor = BANK_COLORS[bankName] ?? '#0B3C7D';

  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(state?.session.step === 'THREEDS');

  const digits = (card?.number ?? '').replace(/\D/g, '');
  const masked = digits.length >= 10 ? `${digits.slice(0, 4)} ${digits.slice(4, 6)}** **** ${digits.slice(-4)}` : '•••• •••• •••• ••••';
  const total = trip ? Math.round(trip.price * Math.max(1, seats.length) * 100) / 100 : 0;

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
      if (password.trim().length < 4) {
        setError(messages.validation.threeDsInvalid);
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
            <div className="obtds__banklogo">
              <span className="obtds__bankmark">{bankName.slice(0, 1)}</span>
              <span>{bankName}</span>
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
            <div className="obtds__merchant">{messages.threeDs.merchant}</div>

            <div className="obtds__summary">
              <div className="obtds__kv obtds__kv--amount">
                <span>{messages.threeDs.amountLine}</span>
                <span>{trCurrency(total)}</span>
              </div>
              <div className="obtds__kv">
                <span>{messages.threeDs.cardLine.replace('{masked}', '')}</span>
                <span>{masked}</span>
              </div>
              {card?.holder && (
                <div className="obtds__kv">
                  <span>Kart Sahibi</span>
                  <span>{card.holder}</span>
                </div>
              )}
              {trip && (
                <div className="obtds__kv">
                  <span>Sefer</span>
                  <span>
                    {trip.origin.name} → {trip.destination.name}
                  </span>
                </div>
              )}
            </div>

            <form onSubmit={submit} noValidate>
              <div className="obtds__field">
                <label htmlFor="tds-password">{messages.threeDs.passwordLabel}</label>
                <input
                  id="tds-password"
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder={messages.threeDs.passwordPlaceholder}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value.slice(0, 24));
                    emitField('threeDsPassword', event.target.value);
                  }}
                />
              </div>

              {error && <div className="obtds__error">{error}</div>}

              <button type="submit" className="obtds__submit" disabled={busy}>
                {busy ? <span className="ob-spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> : messages.threeDs.approve}
              </button>
            </form>

            <button type="button" className="obtds__cancel" onClick={() => router.push('/odeme')}>
              {messages.threeDs.cancel}
            </button>

            {waiting && (
              <div className="obtds__waiting">
                <span className="ob-spinner" style={{ width: 13, height: 13, borderWidth: 2 }} />
                {messages.threeDs.waiting}
              </div>
            )}

            <p className="obtds__help">{messages.threeDs.help}</p>
          </div>
        </div>

        <p className="obtds__footer">
          Bu işlem {bankName} güvenli ödeme altyapısı tarafından korunmaktadır. Şifreniz hiçbir zaman
          OBILET sunucularında saklanmaz.
        </p>
      </div>
      <ToastHost />
    </>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  cardBrand,
  cardBrandLabel,
  cvvLength,
  format,
  groupCardNumber,
  isValidCardNumber,
  messages,
  parseExpiry,
  trCurrency,
  type CardInput,
  type TripDto,
} from '@/lib/shared';
import { api, cardLogoSrc } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader, stepTitle } from '@/components/SiteHeader';
import { ToastHost } from '@/components/ToastHost';

const BRAND_LOGOS = [
  '/obilet/cards/visa-150.png',
  '/obilet/cards/visa-electron-150.png',
  '/obilet/cards/mastercard-i-150.png',
  '/obilet/cards/maestro-150.png',
  '/obilet/cards/american-express.png',
  '/obilet/cards/troy-150.png',
];

export function PaymentView() {
  const router = useRouter();
  const { state, notify, emitField, refresh } = useFunnel();
  const trip = state?.draft?.trip as TripDto | null | undefined;
  const seats = state?.draft?.seats ?? [];
  const passengers = state?.draft?.passengers;
  const draftCard = state?.draft?.card as CardInput | null | undefined;

  const [number, setNumber] = useState('');
  const [holder, setHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [saveCard, setSaveCard] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const expiryRef = useRef<HTMLInputElement>(null);
  const cvvRef = useRef<HTMLInputElement>(null);

  const brand = cardBrand(number);
  const expectedCvv = cvvLength(brand);
  const banner = state?.draft && 'banner' in state.draft ? (state.draft as { banner?: string | null }).banner : null;

  useEffect(() => {
    if (!draftCard) return;
    setNumber(draftCard.number ?? '');
    setHolder(draftCard.holder ?? '');
    setExpiry(draftCard.expiry ?? '');
    setCvv(draftCard.cvv ?? '');
  }, [draftCard]);

  useEffect(() => {
    if (state?.draft?.passengers?.passengers?.length && !holder) {
      setHolder(state.draft.passengers.passengers[0].fullName);
    }
  }, [holder, state?.draft?.passengers]);

  const total = useMemo(() => {
    if (!trip) return 0;
    return Math.round(trip.price * Math.max(1, seats.length) * 100) / 100;
  }, [seats.length, trip]);

  const validate = useCallback((): Record<string, string> => {
    const next: Record<string, string> = {};
    const digits = number.replace(/\D/g, '');
    if (!digits) next.number = messages.validation.cardNumberRequired;
    else if (brand === 'unknown') next.number = messages.validation.cardNumberBrand;
    else if (!isValidCardNumber(digits)) {
      next.number =
        brand === 'amex' && digits.length !== 15
          ? messages.validation.cardNumberLength
          : messages.validation.cardNumberInvalid;
    }
    if (!holder.trim()) next.holder = messages.validation.cardHolderRequired;
    else if (holder.trim().length < 3) next.holder = messages.validation.cardHolderInvalid;
    if (!expiry) next.expiry = messages.validation.expiryRequired;
    else if (!parseExpiry(expiry)) next.expiry = messages.validation.expiryInvalid;
    if (!cvv) next.cvv = messages.validation.cvvRequired;
    else if (cvv.length !== expectedCvv) {
      next.cvv = brand === 'amex' ? messages.validation.cvvAmexInvalid : messages.validation.cvvInvalid;
    }
    return next;
  }, [brand, cvv, expectedCvv, expiry, holder, number]);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      const next = validate();
      setErrors(next);
      if (Object.keys(next).length > 0) {
        notify(Object.values(next)[0]);
        return;
      }
      setBusy(true);
      try {
        await api('/me/card', {
          method: 'POST',
          body: { number: number.replace(/\D/g, ''), holder: holder.trim(), expiry, cvv, saveCard },
        });
        await refresh();
        router.push('/odeme/dogrula');
      } catch (err) {
        notify((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [cvv, expiry, holder, notify, number, refresh, router, saveCard, validate],
  );

  if (!trip) {
    return (
      <>
        <SiteHeader stepLabel={stepTitle('PAYMENT')} showBack onBack={() => router.push('/yolcu')} />
        <main className="ob-list">
          <div className="ob-empty">
            <h2>{messages.trips.emptyTitle}</h2>
            <button type="button" className="ob-btn-ghost" style={{ marginTop: 14 }} onClick={() => router.push('/')}>
              {messages.failed.home}
            </button>
          </div>
        </main>
        <ToastHost />
      </>
    );
  }

  return (
    <>
      <SiteHeader stepLabel={stepTitle('PAYMENT')} showBack onBack={() => router.push('/yolcu')} />
      <form onSubmit={submit} noValidate>
        <main className="ob-page">
          <div className="ob-payhead">
            <img src={trip.operator.logo} alt={trip.operator.name} width={92} height={42} />
            <div>
              <div className="ob-payhead__title">{messages.payment.stepTitle}</div>
              <div className="ob-payhead__body">{messages.payment.stepBody}</div>
            </div>
          </div>

          {banner && <div className="ob-banner">{banner}</div>}

          <div className="ob-section-title">{messages.payment.tripTitle}</div>
          <div className="ob-form-section">
            <div style={{ fontWeight: 700, color: 'var(--ob-head)', fontSize: 16, marginBottom: 10 }}>
              {trip.operator.name}
            </div>
            <div className="ob-kv">
              <span className="ob-kv__k">Kalkış</span>
              <span className="ob-kv__v">: {trip.origin.name}</span>
            </div>
            <div className="ob-kv">
              <span className="ob-kv__k">Varış</span>
              <span className="ob-kv__v">: {trip.destination.name}</span>
            </div>
            <div className="ob-kv">
              <span className="ob-kv__k">Koltuk</span>
              <span className="ob-kv__v">
                :{' '}
                <span className="ob-seatpills">
                  {seats.map((seatNo) => {
                    const p = passengers?.passengers?.find((x) => x.seatNo === seatNo);
                    const cls = p?.gender === 'female' ? ' ob-seatpill--female' : p?.gender === 'male' ? ' ob-seatpill--male' : '';
                    return (
                      <span key={seatNo} className={`ob-seatpill${cls}`}>
                        {seatNo}
                      </span>
                    );
                  })}
                </span>
              </span>
            </div>
          </div>

          <div className="ob-section-title">FİYAT BİLGİLERİ</div>
          <div className="ob-form-section">
            <div className="ob-price-row">
              <span>{messages.payment.ticketAmount}</span>
              <span>{trCurrency(total)}</span>
            </div>
          </div>

          <div className="ob-section-title">Ödeme Bilgileri</div>
          <div className="ob-form-section">
            <span className="ob-pay-tab">{messages.payment.cardTab}</span>
            <div className="ob-cardlogos">
              {BRAND_LOGOS.map((src) => (
                <img key={src} src={src} alt="" height={24} />
              ))}
            </div>

            <div className="ob-field">
              <label htmlFor="card-number">{messages.payment.cardNumber}</label>
              <div className="ob-cardinput-wrap">
                <input
                  id="card-number"
                  className="ob-input"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  data-mask
                  placeholder="••••  ••••  ••••  ••••"
                  value={groupCardNumber(number)}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, 19);
                    setNumber(digits);
                    emitField('cardNumber', digits);
                    if (digits.length === 19 || (digits.length >= 15 && /^3[47]/.test(digits))) {
                      expiryRef.current?.focus();
                    }
                  }}
                />
                {brand !== 'unknown' && (
                  <img className="ob-cardbrand" src={cardLogoSrc(brand)} alt={cardBrandLabel(brand)} />
                )}
              </div>
              {errors.number && <div className="ob-error">{errors.number}</div>}
            </div>

            <div className="ob-field">
              <label htmlFor="card-holder">{messages.payment.cardHolder}</label>
              <input
                id="card-holder"
                className="ob-input"
                autoComplete="cc-name"
                value={holder}
                onChange={(event) => {
                  setHolder(event.target.value.toLocaleUpperCase('tr-TR'));
                  emitField('cardHolder', event.target.value);
                }}
              />
              {errors.holder && <div className="ob-error">{errors.holder}</div>}
            </div>

            <div className="ob-row2">
              <div className="ob-field">
                <label htmlFor="card-expiry">{messages.payment.expiry}</label>
                <input
                  id="card-expiry"
                  ref={expiryRef}
                  className="ob-input"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  data-mask
                  placeholder="AA/YY"
                  value={expiry}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, 4);
                    const formatted = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
                    setExpiry(formatted);
                    emitField('cardExpiry', formatted);
                    if (digits.length === 4) cvvRef.current?.focus();
                  }}
                />
                {errors.expiry && <div className="ob-error">{errors.expiry}</div>}
              </div>

              <div className="ob-field">
                <label htmlFor="card-cvv">{messages.payment.cvv}</label>
                <input
                  id="card-cvv"
                  ref={cvvRef}
                  className="ob-input"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  data-mask
                  maxLength={expectedCvv}
                  placeholder={expectedCvv === 4 ? '••••' : '•••'}
                  value={cvv}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, expectedCvv);
                    setCvv(digits);
                    emitField('cardCvv', digits);
                  }}
                />
                {errors.cvv && <div className="ob-error">{errors.cvv}</div>}
              </div>
            </div>

            <label className="ob-check">
              <input type="checkbox" checked={saveCard} onChange={(event) => setSaveCard(event.target.checked)} />
              <span>{messages.payment.saveCard}</span>
            </label>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
                color: 'var(--ob-muted)',
                marginBottom: 14,
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1f9b78" strokeWidth="2" aria-hidden="true">
                <path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z" />
                <path d="M8.5 12l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {messages.payment.secure3d}
            </div>

            <button type="submit" className="ob-btn-primary" disabled={busy}>
              {busy ? <span className="ob-spinner" /> : `${messages.payment.pay}`}
            </button>
          </div>

          <div className="ob-safe">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d23b38" strokeWidth="2" aria-hidden="true">
              <path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z" />
              <rect x="9" y="10" width="6" height="5" rx="1" fill="#d23b38" stroke="none" />
              <path d="M10 10V8.5a2 2 0 0 1 4 0V10" />
            </svg>
            <span>{messages.payment.terms}</span>
          </div>
        </main>

        <div className="ob-orderbar">
          <div className="ob-orderbar__info">
            <div className="ob-orderbar__op">
              {messages.payment.summaryOperator}: {trip.operator.name}
            </div>
            <div className="ob-orderbar__op">
              {messages.payment.summarySeats}: {seats.join(', ')}
            </div>
            <div className="ob-orderbar__total">{trCurrency(total)}</div>
          </div>
          <button type="button" className="ob-linkbtn" onClick={() => router.push('/koltuk')}>
            {messages.payment.cancel}
          </button>
          <button type="submit" className="ob-paybtn" disabled={busy}>
            {busy ? <span className="ob-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : messages.payment.pay}
          </button>
        </div>
      </form>
      <ToastHost />
    </>
  );
}

export function formatExpiryHint(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function totalFor(trip: TripDto | null | undefined, seats: number[]): number {
  if (!trip) return 0;
  return Math.round(trip.price * Math.max(1, seats.length) * 100) / 100;
}

export const paymentFormat = format;

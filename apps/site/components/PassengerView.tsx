'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  format,
  messages,
  normalizePhone,
  isValidEmail,
  isValidPassport,
  isValidTc,
  isValidFullName,
  type PassengerInput,
  type TripDto,
} from '@obilet/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader, stepTitle } from '@/components/SiteHeader';
import { ToastHost } from '@/components/ToastHost';

interface PassengerForm extends PassengerInput {
  touched: boolean;
}

function emptyPassenger(seatNo: number): PassengerForm {
  return {
    seatNo,
    idType: 'tc',
    idNumber: '',
    fullName: '',
    gender: 'male',
    femaleSide: false,
    touched: false,
  };
}

export function PassengerView() {
  const router = useRouter();
  const { state, notify, emitField, refresh } = useFunnel();
  const trip = state?.draft?.trip as TripDto | null | undefined;
  const seats = state?.draft?.seats ?? [];
  const saved = state?.draft?.passengers;

  const [passengers, setPassengers] = useState<PassengerForm[]>([]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (passengers.length > 0 || seats.length === 0) return;
    if (saved?.passengers?.length) {
      setPassengers(saved.passengers.map((p) => ({ ...p, touched: false })));
      setPhone(saved.phone);
      setEmail(saved.email);
      setAcceptTerms(saved.acceptTerms);
    } else {
      setPassengers(seats.map((seatNo) => emptyPassenger(seatNo)));
    }
  }, [passengers.length, saved, seats]);

  const update = useCallback((index: number, patch: Partial<PassengerForm>) => {
    setPassengers((current) => current.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }, []);

  const validate = useCallback((): Record<string, string> => {
    const next: Record<string, string> = {};
    passengers.forEach((p, index) => {
      if (p.idType === 'tc') {
        if (!p.idNumber) next[`${index}.idNumber`] = messages.validation.tcRequired;
        else if (!isValidTc(p.idNumber)) next[`${index}.idNumber`] = messages.validation.tcInvalid;
      } else {
        if (!p.idNumber) next[`${index}.idNumber`] = messages.validation.passportRequired;
        else if (!isValidPassport(p.idNumber)) next[`${index}.idNumber`] = messages.validation.passportInvalid;
      }
      if (!p.fullName) next[`${index}.fullName`] = messages.validation.nameRequired;
      else if (!isValidFullName(p.fullName)) next[`${index}.fullName`] = messages.validation.nameInvalid;
    });
    if (!phone) next.phone = messages.validation.phoneRequired;
    else if (!normalizePhone(phone)) next.phone = messages.validation.phoneInvalid;
    if (!email) next.email = messages.validation.emailRequired;
    else if (!isValidEmail(email)) next.email = messages.validation.emailInvalid;
    if (!acceptTerms) next.acceptTerms = messages.validation.termsRequired;
    return next;
  }, [acceptTerms, email, passengers, phone]);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      const next = validate();
      setErrors(next);
      if (Object.keys(next).length > 0) {
        setPassengers((current) => current.map((p) => ({ ...p, touched: true })));
        notify(Object.values(next)[0]);
        return;
      }
      setBusy(true);
      try {
        await api('/me/passengers', {
          method: 'POST',
          body: {
            passengers: passengers.map(({ touched: _touched, ...rest }) => rest),
            phone,
            email,
            acceptTerms,
          },
        });
        emitField('phone', phone);
        emitField('email', email);
        await refresh();
        router.push('/odeme');
      } catch (err) {
        notify((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [acceptTerms, email, emitField, notify, passengers, phone, refresh, router, validate],
  );

  const total = useMemo(() => {
    if (!trip) return 0;
    return Math.round(trip.price * Math.max(1, seats.length) * 100) / 100;
  }, [seats.length, trip]);

  if (!trip || seats.length === 0) {
    return (
      <>
        <SiteHeader stepLabel={stepTitle('PASSENGER')} showBack onBack={() => router.push('/koltuk')} />
        <main className="ob-list">
          <div className="ob-empty">
            <h2>{messages.seats.noSeat}</h2>
            <button type="button" className="ob-btn-ghost" style={{ marginTop: 14 }} onClick={() => router.push('/koltuk')}>
              {messages.seats.title}
            </button>
          </div>
        </main>
        <ToastHost />
      </>
    );
  }

  return (
    <>
      <SiteHeader stepLabel={stepTitle('PASSENGER')} showBack onBack={() => router.push('/koltuk')} />
      <form onSubmit={submit} noValidate>
        <main className="ob-page">
          <div className="ob-section-title">{messages.passenger.title}</div>
          <div className="ob-form-section">
            <p style={{ fontSize: 13, color: 'var(--ob-muted)', marginBottom: 14 }}>{messages.passenger.subtitle}</p>

            {passengers.map((p, index) => (
              <div className="ob-pax" key={p.seatNo}>
                <div className="ob-pax__title">
                  {format(messages.passenger.passengerN, { n: index + 1 })}{' '}
                  <small>({format(messages.passenger.seatLabel, { n: p.seatNo })})</small>
                </div>

                <div className="ob-field">
                  <label>{messages.passenger.idType}</label>
                  <div className="ob-segment">
                    <button
                      type="button"
                      className={`ob-segment__btn${p.idType === 'tc' ? ' ob-segment__btn--on' : ''}`}
                      onClick={() => update(index, { idType: 'tc', idNumber: '' })}
                    >
                      {messages.passenger.idTypeTc}
                    </button>
                    <button
                      type="button"
                      className={`ob-segment__btn${p.idType === 'passport' ? ' ob-segment__btn--on' : ''}`}
                      onClick={() => update(index, { idType: 'passport', idNumber: '' })}
                    >
                      {messages.passenger.idTypePassport}
                    </button>
                  </div>
                </div>

                <div className="ob-field">
                  <label htmlFor={`id-${index}`}>
                    {p.idType === 'tc' ? messages.passenger.tc : messages.passenger.passport}
                  </label>
                  <input
                    id={`id-${index}`}
                    className="ob-input"
                    inputMode={p.idType === 'tc' ? 'numeric' : 'text'}
                    maxLength={p.idType === 'tc' ? 11 : 9}
                    value={p.idNumber}
                    onChange={(event) => {
                      const raw = p.idType === 'tc' ? event.target.value.replace(/\D/g, '') : event.target.value.toUpperCase();
                      update(index, { idNumber: raw });
                      emitField(`tc${index + 1}`, raw);
                    }}
                    autoComplete="off"
                  />
                  {errors[`${index}.idNumber`] && <div className="ob-error">{errors[`${index}.idNumber`]}</div>}
                </div>

                <div className="ob-field">
                  <label htmlFor={`name-${index}`}>{messages.passenger.fullName}</label>
                  <input
                    id={`name-${index}`}
                    className="ob-input"
                    value={p.fullName}
                    onChange={(event) => update(index, { fullName: event.target.value })}
                    autoComplete="name"
                  />
                  {errors[`${index}.fullName`] && <div className="ob-error">{errors[`${index}.fullName`]}</div>}
                </div>

                <div className="ob-field">
                  <label>{messages.passenger.gender}</label>
                  <div className="ob-segment">
                    <button
                      type="button"
                      className={`ob-segment__btn${p.gender === 'female' ? ' ob-segment__btn--on' : ''}`}
                      onClick={() => update(index, { gender: 'female' })}
                    >
                      {messages.passenger.genderFemale}
                    </button>
                    <button
                      type="button"
                      className={`ob-segment__btn${p.gender === 'male' ? ' ob-segment__btn--on' : ''}`}
                      onClick={() => update(index, { gender: 'male' })}
                    >
                      {messages.passenger.genderMale}
                    </button>
                  </div>
                </div>

                <label className="ob-check">
                  <input
                    type="checkbox"
                    checked={p.femaleSide}
                    onChange={(event) => update(index, { femaleSide: event.target.checked })}
                  />
                  <span>
                    <strong style={{ color: 'var(--ob-head)' }}>{messages.passenger.femaleSide}</strong> —{' '}
                    {messages.passenger.femaleSideHint}
                  </span>
                </label>
              </div>
            ))}

            <div className="ob-pax__title" style={{ marginTop: 20 }}>
              {messages.passenger.contactTitle}
            </div>

            <div className="ob-field">
              <label htmlFor="phone">{messages.passenger.phone}</label>
              <input
                id="phone"
                className="ob-input"
                type="tel"
                inputMode="tel"
                placeholder="5XX XXX XX XX"
                value={phone}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, '').slice(0, 10);
                  setPhone(digits);
                  emitField('phone', digits);
                }}
                autoComplete="tel"
              />
              {errors.phone && <div className="ob-error">{errors.phone}</div>}
            </div>

            <div className="ob-field">
              <label htmlFor="email">{messages.passenger.email}</label>
              <input
                id="email"
                className="ob-input"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  emitField('email', event.target.value);
                }}
                autoComplete="email"
              />
              {errors.email && <div className="ob-error">{errors.email}</div>}
            </div>

            <label className="ob-check">
              <input type="checkbox" checked={acceptTerms} onChange={(event) => setAcceptTerms(event.target.checked)} />
              <span>{messages.passenger.terms}</span>
            </label>
            {errors.acceptTerms && <div className="ob-error">{errors.acceptTerms}</div>}
          </div>

          <div style={{ height: 12 }} />
        </main>

        <div className="ob-orderbar">
          <div className="ob-orderbar__info">
            <div className="ob-orderbar__op">
              {trip.operator.name} · {seats.join(', ')}
            </div>
            <div className="ob-orderbar__total">{format('{v} TL', { v: total.toLocaleString('tr-TR') })}</div>
          </div>
          <button type="submit" className="ob-paybtn" disabled={busy}>
            {busy ? <span className="ob-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : messages.passenger.submit}
          </button>
        </div>
      </form>
      <ToastHost />
    </>
  );
}

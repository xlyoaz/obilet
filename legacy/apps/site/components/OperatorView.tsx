'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, messages, trCurrency, type TripDto } from '@obilet/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader, stepTitle } from '@/components/SiteHeader';
import { ToastHost } from '@/components/ToastHost';
import { longDateTr } from '@/components/SearchControls';

type Filter = 'all' | 'cheap' | 'early';

export function OperatorView({ initialTrip }: { initialTrip?: string }) {
  const router = useRouter();
  const { state, notify, emitField, refresh } = useFunnel();
  const trip = state?.draft?.trip ?? null;
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState(false);

  const variants = useMemo<TripDto[]>(() => {
    if (!trip) return [];
    const base = trip as TripDto;
    const offsets = [
      { operator: base.operator, delta: 0, minutes: 0 },
      { operator: { ...base.operator, name: 'Metro Turizm', logo: '/obilet/ops/330.png' }, delta: 20, minutes: 15 },
      { operator: { ...base.operator, name: 'Pamukkale Turizm', logo: '/obilet/ops/3421.png' }, delta: -15, minutes: 30 },
      { operator: { ...base.operator, name: 'Süha Turizm', logo: '/obilet/ops/33752.png' }, delta: 45, minutes: 45 },
      { operator: { ...base.operator, name: 'Varan Turizm', logo: '/obilet/ops/33780.png' }, delta: 70, minutes: 0 },
      { operator: { ...base.operator, name: 'FlixBus', logo: '/obilet/ops/55746.png' }, delta: 10, minutes: 20 },
    ];
    return offsets.map((entry, index) => ({
      ...base,
      id: index === 0 ? base.id : `${base.id}-v${index}`,
      operator: entry.operator,
      price: Math.max(199, base.price + entry.delta),
      departureAt: new Date(new Date(base.departureAt).getTime() + entry.minutes * 60000).toISOString(),
      arrivalAt: new Date(new Date(base.arrivalAt).getTime() + entry.minutes * 60000).toISOString(),
    }));
  }, [trip]);

  const filtered = useMemo(() => {
    const copy = [...variants];
    if (filter === 'cheap') return copy.sort((a, b) => a.price - b.price).slice(0, 3);
    if (filter === 'early') return copy.sort((a, b) => new Date(a.departureAt).getTime() - new Date(b.departureAt).getTime());
    return copy;
  }, [filter, variants]);

  const confirm = useCallback(async () => {
    if (!trip) return;
    setBusy(true);
    try {
      await api('/me/step', { method: 'POST', body: { step: 'SEATS' } });
      emitField('operator', (trip as TripDto).operator.name);
      await refresh();
      router.push('/koltuk');
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, [emitField, notify, refresh, router, trip]);

  if (!trip) {
    return (
      <>
        <SiteHeader stepLabel={stepTitle('OPERATOR')} showBack onBack={() => router.push('/seferler')} />
        <main className="ob-list">
          <div className="ob-empty">
            <h2>{messages.operator.empty}</h2>
            <button type="button" className="ob-btn-ghost" style={{ marginTop: 14 }} onClick={() => router.push('/')}>
              {messages.failed.home}
            </button>
          </div>
        </main>
        <ToastHost />
      </>
    );
  }

  const typed = trip as TripDto;
  const date = typed.departureAt.slice(0, 10);

  return (
    <>
      <SiteHeader stepLabel={stepTitle('OPERATOR')} showBack onBack={() => router.push('/seferler')} />
      <div className="ob-routebar">
        <div className="ob-routebar__inner">
          <div className="ob-routebar__route">
            <span>{typed.origin.name}</span>
            <span className="ob-routebar__swap" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M7 4l-4 4 4 4V9h9V7H7V4zm10 8v3H8v2h9v3l4-4-4-4z" />
              </svg>
            </span>
            <span>{typed.destination.name}</span>
          </div>
          <div className="ob-routebar__date-row">
            <span className="ob-routebar__date">{longDateTr(date)}</span>
          </div>
        </div>
      </div>

      <div className="ob-toolbar">
        {(
          [
            ['all', messages.operator.all],
            ['cheap', messages.operator.cheapest],
            ['early', messages.operator.fastest],
          ] as Array<[Filter, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`ob-chip${filter === key ? ' ob-chip--on' : ''}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <main className="ob-list" style={{ paddingBottom: 'calc(90px + var(--safe-bottom))' }}>
        <p style={{ fontSize: 13, color: 'var(--ob-muted)', margin: '0 2px 10px' }}>
          {format(messages.operator.subtitle, {
            origin: typed.origin.name,
            destination: typed.destination.name,
            date: longDateTr(date),
          })}
        </p>

        {filtered.map((variant, index) => (
          <div key={variant.id} className="ob-opcard" data-testid={`operator-${index}`}>
            <div className="ob-opcard__logo">
              <img src={variant.operator.logo} alt={variant.operator.name} width={78} height={36} />
            </div>
            <div className="ob-opcard__body">
              <div className="ob-opcard__name">{variant.operator.name}</div>
              <div className="ob-opcard__meta">
                <span>★ {variant.operator.rating.toFixed(1)}</span>
                <span>{variant.operator.layout}</span>
                <span>{variant.services.slice(0, 2).join(' · ')}</span>
              </div>
            </div>
            <div className="ob-opcard__right">
              <div className="ob-opcard__price">{trCurrency(variant.price)}</div>
              <div style={{ fontSize: 11.5, color: 'var(--ob-muted)' }}>{messages.trips.perPerson}</div>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="ob-btn-primary"
          style={{ marginTop: 8 }}
          disabled={busy}
          onClick={() => void confirm()}
        >
          {busy ? <span className="ob-spinner" /> : `${typed.operator.name} · ${messages.common.continue}`}
        </button>

        <p style={{ fontSize: 11.5, color: 'var(--ob-muted)', padding: '14px 6px 0', lineHeight: 1.6 }}>
          {messages.operator.amenities}: {typed.services.join(', ')}
        </p>
      </main>
      <ToastHost />
    </>
  );
}

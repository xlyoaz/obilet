'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, messages, trCurrency, type TripDto } from '@/lib/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader, stepTitle } from '@/components/SiteHeader';
import { ToastHost } from '@/components/ToastHost';
import { longDateTr } from '@/components/SearchControls';
import { findProvinceById } from '@/lib/cities';

type SortMode = 'recommended' | 'price' | 'departure' | 'duration';

const SORT_LABELS: Record<SortMode, string> = {
  recommended: messages.trips.sortRecommended,
  price: messages.trips.sortPrice,
  departure: messages.trips.sortDeparture,
  duration: messages.trips.sortDuration,
};

export function TripsView({ initialOrigin, initialDestination, initialDate }: {
  initialOrigin?: string;
  initialDestination?: string;
  initialDate?: string;
}) {
  const router = useRouter();
  const { state, notify, emitField, refresh } = useFunnel();
  const draft = state?.draft;
  const search = draft?.search ?? null;
  const originId = search?.originId ?? initialOrigin ?? '';
  const destinationId = search?.destinationId ?? initialDestination ?? '';
  const date = search?.date ?? initialDate ?? '';

  const [trips, setTrips] = useState<TripDto[]>([]);
  const [source, setSource] = useState<'live' | 'seed'>('seed');
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<SortMode>('recommended');
  const [error, setError] = useState<string | null>(null);
  const [selecting, setSelecting] = useState<string | null>(null);

  const originName = findProvinceById(originId)?.name ?? '—';
  const destinationName = findProvinceById(destinationId)?.name ?? '—';

  const load = useCallback(async () => {
    if (!originId || !destinationId || !date) return;
    setLoading(true);
    setError(null);

    // A deep link or a typed URL reaches this page without the homepage search
    // submit, which is what normally records the route and promotes the step.
    // Persisting it here keeps "Seç" from hitting a step conflict, and is a
    // no-op once the search is already saved.
    if (state?.session && !search) {
      void api('/me/search', {
        method: 'POST',
        body: { originId, destinationId, date, passengers: 1 },
      })
        .then(() => refresh())
        .catch(() => undefined);
    }
    try {
      const payload = await api<{ trips: TripDto[]; source: 'live' | 'seed' }>('/trips/search', {
        method: 'POST',
        body: { originId, destinationId, date },
        auth: false,
      });
      setTrips(payload.trips);
      setSource(payload.source);
      emitField('trips', `${payload.trips.length} sefer`);
    } catch (err) {
      setError((err as Error).message);
      setTrips([]);
    } finally {
      setLoading(false);
    }
  }, [date, destinationId, emitField, originId, refresh, search, state?.session]);

  useEffect(() => {
    void load();
  }, [load]);

  const sorted = useMemo(() => {
    const copy = [...trips];
    switch (sort) {
      case 'price':
        return copy.sort((a, b) => a.price - b.price);
      case 'departure':
        return copy.sort((a, b) => new Date(a.departureAt).getTime() - new Date(b.departureAt).getTime());
      case 'duration':
        return copy.sort((a, b) => a.durationMinutes - b.durationMinutes);
      default:
        return copy;
    }
  }, [sort, trips]);

  const pick = useCallback(
    async (trip: TripDto) => {
      setSelecting(trip.id);
      try {
        await api('/me/trip', { method: 'POST', body: { tripId: trip.id } });
        emitField('trip', `${trip.operator.name} ${trip.price} TL`);
        await refresh();
        router.push(`/operator?trip=${trip.id}`);
      } catch (err) {
        notify((err as Error).message);
      } finally {
        setSelecting(null);
      }
    },
    [emitField, notify, refresh, router],
  );

  const shiftDay = (days: number) => {
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + days);
    const next = dt.toISOString().slice(0, 10);
    router.push(`/seferler?o=${originId}&d=${destinationId}&date=${next}&p=${search?.passengers ?? 1}`);
  };

  return (
    <>
      <SiteHeader
        stepLabel={stepTitle('TRIPS')}
        showBack
        onBack={() => router.push('/')}
      />
      <div className="ob-routebar">
        <div className="ob-routebar__inner">
          <div className="ob-routebar__route">
            <span>{originName}</span>
            <span className="ob-routebar__swap" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M7 4l-4 4 4 4V9h9V7H7V4zm10 8v3H8v2h9v3l4-4-4-4z" />
              </svg>
            </span>
            <span>{destinationName}</span>
          </div>
          <div className="ob-routebar__date-row">
            <button type="button" className="ob-daybtn" onClick={() => shiftDay(-1)}>
              {messages.trips.prevDay}
            </button>
            <span className="ob-routebar__date">{date ? longDateTr(date) : '—'}</span>
            <button type="button" className="ob-daybtn" onClick={() => shiftDay(1)}>
              {messages.trips.nextDay}
            </button>
          </div>
        </div>
      </div>

      <div className="ob-toolbar">
        {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            className={`ob-chip${sort === mode ? ' ob-chip--on' : ''}`}
            onClick={() => setSort(mode)}
          >
            {SORT_LABELS[mode]}
          </button>
        ))}
      </div>
      <main className="ob-list">
        {loading && <TripSkeletons />}

        {!loading && error && (
          <div className="ob-empty">
            <h2>{messages.trips.emptyTitle}</h2>
            <p>{error}</p>
            <button type="button" className="ob-btn-ghost" style={{ marginTop: 14 }} onClick={() => void load()}>
              {messages.common.retry}
            </button>
          </div>
        )}

        {!loading && !error && sorted.length === 0 && (
          <div className="ob-empty">
            <h2>{messages.trips.emptyTitle}</h2>
            <p>{messages.trips.emptyBody}</p>
          </div>
        )}

        {!loading &&
          !error &&
          sorted.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              busy={selecting === trip.id}
              onSelect={() => void pick(trip)}
              passengers={search?.passengers ?? 1}
            />
          ))}

        <p style={{ fontSize: 11.5, color: 'var(--ob-muted)', padding: '14px 6px 0', lineHeight: 1.6 }}>
          Fiyatlar kişi başıdır ve seçilen koltuk sayısına göre güncellenir.
        </p>
      </main>
      <ToastHost />
    </>
  );
}

function TripCard({
  trip,
  busy,
  onSelect,
  passengers,
}: {
  trip: TripDto;
  busy: boolean;
  onSelect: () => void;
  passengers: number;
}) {
  const departure = new Date(trip.departureAt);
  const arrival = new Date(trip.arrivalAt);
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }).format(departure),
  );
  const night = hour < 6;
  const total = Math.round(trip.price * passengers * 100) / 100;
  const lowSeats = trip.availableSeats <= 6;
  const soldOut = trip.availableSeats === 0;

  return (
    <article className="ob-trip" data-testid={`trip-${trip.id}`}>
      <div className="ob-trip__grid">
        <div className="ob-trip__logo">
          <img src={trip.operator.logo} alt={trip.operator.name} width={90} height={36} />
        </div>
        <div className={`ob-trip__time${night ? ' ob-trip__time--night' : ''}`}>
          {night && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            </svg>
          )}
          {fmt(departure)} → {fmt(arrival)}
        </div>
        <div className="ob-trip__price">{trCurrency(total)}</div>
      </div>
      <div className="ob-trip__sub">
        <span className="ob-trip__dur">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" strokeLinecap="round" />
          </svg>
          {format(messages.trips.durationFormat, {
            h: Math.floor(trip.durationMinutes / 60),
            m: trip.durationMinutes % 60,
          })}
        </span>
        <span className="ob-trip__route" style={{ padding: 0 }}>
          {trip.origin.station} → {trip.destination.station}
        </span>
        <span className={`ob-trip__seats${lowSeats ? ' ob-trip__seats--low' : ''}`}>
          {soldOut ? messages.trips.soldOut : format(messages.trips.seatsLeft, { n: trip.availableSeats })}
        </span>
      </div>
      <div className="ob-trip__foot">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="ob-tag">{trip.operator.layout}</span>
          {trip.services.slice(0, 2).map((service) => (
            <span key={service} className="ob-tag ob-tag--green">
              {service}
            </span>
          ))}
        </div>
        <button type="button" className="ob-select-btn" disabled={soldOut || busy} onClick={onSelect}>
          {busy ? <span className="ob-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : messages.trips.select}
        </button>
      </div>
    </article>
  );
}

function TripSkeletons() {
  return (
    <div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="ob-trip" style={{ padding: 14 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <div className="ob-skeleton" style={{ width: 84, height: 34 }} />
            <div style={{ flex: 1 }}>
              <div className="ob-skeleton" style={{ width: '55%', height: 14, marginBottom: 8 }} />
              <div className="ob-skeleton" style={{ width: '35%', height: 12 }} />
            </div>
            <div className="ob-skeleton" style={{ width: 72, height: 20 }} />
          </div>
          <div className="ob-skeleton" style={{ width: '100%', height: 1, margin: '14px 0 10px' }} />
          <div className="ob-skeleton" style={{ width: '40%', height: 12 }} />
        </div>
      ))}
    </div>
  );
}

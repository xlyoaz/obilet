'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, messages } from '@obilet/shared';
import { api } from '@/lib/api';
import { findProvinceById, findProvinceByName, pushRecentSearch, searchProvinces, type Province } from '@/lib/cities';
import { useFunnel } from './FunnelProvider';
import { SiteHeader } from './SiteHeader';
import { ToastHost } from './ToastHost';
import {
  CalendarSheet,
  CityField,
  PassengerStepper,
  isoAddDays,
  istanbulTodayIso,
  longDateTr,
  shortDateTr,
} from './SearchControls';

const SLOGANS = [
  'Popüler Seyahat Uygulaması',
  'Güvenilir Seyahat Uygulaması',
  'Bütçe Dostu Seyahat Uygulaması',
];

export function LandingView() {
  const router = useRouter();
  const { state, notify, emitField, refresh } = useFunnel();
  const draft = state?.draft;

  const [origin, setOrigin] = useState<Province | null>(null);
  const [destination, setDestination] = useState<Province | null>(null);
  const [originText, setOriginText] = useState('');
  const [destinationText, setDestinationText] = useState('');
  const [date, setDate] = useState<string>(istanbulTodayIso());
  const [passengers, setPassengers] = useState(1);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [sloganIndex, setSloganIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const hydrated = useRef(false);

  const originResults = useMemo(() => searchProvinces(originText, 7).map((m) => m.province), [originText]);
  const destinationResults = useMemo(
    () => searchProvinces(destinationText, 7).map((m) => m.province),
    [destinationText],
  );

  useEffect(() => {
    const timer = setInterval(() => setSloganIndex((i) => (i + 1) % SLOGANS.length), 3600);
    return () => clearInterval(timer);
  }, []);

  // Restore the Redis-backed draft once, so a refresh keeps entered values.
  useEffect(() => {
    if (!draft || hydrated.current) return;
    hydrated.current = true;
    if (draft.search) {
      const o = findProvinceById(draft.search.originId);
      const d = findProvinceById(draft.search.destinationId);
      if (o) {
        setOrigin(o);
        setOriginText(o.name);
      }
      if (d) {
        setDestination(d);
        setDestinationText(d.name);
      }
      if (draft.search.date) setDate(draft.search.date);
      if (draft.search.passengers) setPassengers(draft.search.passengers);
    } else {
      const o = searchProvinces('istanbul', 1)[0]?.province ?? null;
      const d = findProvinceByName('Ankara') ?? null;
      if (o) {
        setOrigin(o);
        setOriginText(o.name);
      }
      if (d) {
        setDestination(d);
        setDestinationText(d.name);
      }
    }
  }, [draft]);

  const swap = useCallback(() => {
    setOrigin(destination);
    setDestination(origin);
    setOriginText(destination?.name ?? '');
    setDestinationText(origin?.name ?? '');
  }, [destination, origin]);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      const nextErrors: Record<string, string> = {};
      const originResolved =
        origin ?? searchProvinces(originText, 1)[0]?.province ?? findProvinceByName(originText);
      const destinationResolved =
        destination ?? searchProvinces(destinationText, 1)[0]?.province ?? findProvinceByName(destinationText);

      if (!originResolved) nextErrors.origin = messages.validation.originRequired;
      if (!destinationResolved) nextErrors.destination = messages.validation.destinationRequired;
      if (originResolved && destinationResolved && originResolved.id === destinationResolved.id) {
        nextErrors.destination = messages.validation.sameCity;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) nextErrors.date = messages.validation.dateRequired;
      else if (date < istanbulTodayIso()) nextErrors.date = messages.validation.datePast;
      else if (date > isoAddDays(istanbulTodayIso(), 90)) nextErrors.date = messages.validation.dateTooFar;
      if (passengers < 1 || passengers > 4) nextErrors.passengers = messages.validation.passengersRange;

      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) {
        notify(Object.values(nextErrors)[0]);
        return;
      }

      setSubmitting(true);
      try {
        await api('/me/search', {
          method: 'POST',
          body: {
            originId: originResolved!.id,
            destinationId: destinationResolved!.id,
            date,
            passengers,
          },
        });
        pushRecentSearch({
          originId: originResolved!.id,
          originName: originResolved!.name,
          destinationId: destinationResolved!.id,
          destinationName: destinationResolved!.name,
          date,
          passengers,
        });
        emitField('search', `${originResolved!.name} → ${destinationResolved!.name} · ${date} · ${passengers} kişi`);
        await refresh();
        router.push(`/seferler?o=${originResolved!.id}&d=${destinationResolved!.id}&date=${date}&p=${passengers}`);
      } catch (err) {
        notify((err as Error).message);
      } finally {
        setSubmitting(false);
      }
    },
    [date, destination, destinationText, emitField, notify, origin, originText, passengers, refresh, router],
  );

  return (
    <>
      <SiteHeader />
      <main className="ob-home">
        <div className="ob-hero">
          <div className="ob-hero__inner">
            <div className="ob-hero__slogan">
              <span>Türkiye&apos;nin</span>
              <div className="ob-hero__rotator" aria-live="polite">
                <span key={sloganIndex}>{SLOGANS[sloganIndex]}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="ob-searchcard">
          <form className="ob-searchform" onSubmit={submit} noValidate>
            <div className="ob-locpair">
              <CityField
                label={messages.landing.originLabel}
                placeholder={messages.landing.originPlaceholder}
                value={originText}
                results={originResults}
                testId="origin-input"
                invalid={Boolean(errors.origin)}
                onQueryChange={(q) => {
                  setOriginText(q);
                  setOrigin(null);
                  emitField('origin', q);
                }}
                onSelect={(province) => {
                  setOrigin(province);
                  setOriginText(province.name);
                  setErrors((e) => ({ ...e, origin: '' }));
                  emitField('origin', province.name);
                }}
              />
              <button type="button" className="ob-swap" onClick={swap} aria-label={messages.landing.swap}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 4l-4 4 4 4V9h9V7H7V4zm10 8v3H8v2h9v3l4-4-4-4z" />
                </svg>
              </button>
              <CityField
                label={messages.landing.destinationLabel}
                placeholder={messages.landing.destinationPlaceholder}
                value={destinationText}
                results={destinationResults}
                testId="destination-input"
                invalid={Boolean(errors.destination)}
                onQueryChange={(q) => {
                  setDestinationText(q);
                  setDestination(null);
                  emitField('destination', q);
                }}
                onSelect={(province) => {
                  setDestination(province);
                  setDestinationText(province.name);
                  setErrors((e) => ({ ...e, destination: '' }));
                  emitField('destination', province.name);
                }}
              />
            </div>
            {errors.origin && <div className="ob-error">{errors.origin}</div>}
            {errors.destination && <div className="ob-error">{errors.destination}</div>}

            <div className="ob-datefield">
              <button
                type="button"
                className="ob-datebtn"
                onClick={() => setCalendarOpen(true)}
                data-testid="date-button"
              >
                <div className="ob-datebtn__label">{messages.landing.dateLabel}</div>
                <div className="ob-datebtn__value">{longDateTr(date)}</div>
              </button>
            </div>
            {errors.date && <div className="ob-error">{errors.date}</div>}

            <div className="ob-quick">
              <button
                type="button"
                className={date === istanbulTodayIso() ? 'on' : ''}
                onClick={() => setDate(istanbulTodayIso())}
              >
                {messages.landing.today}
              </button>
              <button
                type="button"
                className={date === isoAddDays(istanbulTodayIso(), 1) ? 'on' : ''}
                onClick={() => setDate(isoAddDays(istanbulTodayIso(), 1))}
              >
                {messages.landing.tomorrow}
              </button>
            </div>

            <PassengerStepper
              value={passengers}
              onChange={(next) => {
                setPassengers(next);
                emitField('passengers', String(next));
              }}
            />

            <button type="submit" className="ob-searchbtn" disabled={submitting} data-testid="search-button">
              {submitting ? <span className="ob-spinner" /> : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1h-1a2 2 0 1 1-4 0H9a2 2 0 1 1-4 0H5a1 1 0 0 1-1-1zm2-9v4h12V7H6z" />
                </svg>
              )}
              {messages.landing.searchCtaBus}
            </button>
          </form>

          <RecentSearches
            onPick={(entry) => {
              setOriginText(entry.originName);
              setDestinationText(entry.destinationName);
              setDate(entry.date);
              setPassengers(entry.passengers);
              const o = findProvinceById(entry.originId);
              const d = findProvinceById(entry.destinationId);
              if (o) setOrigin(o);
              if (d) setDestination(d);
            }}
          />
        </div>

        <div className="ob-features">
          <div className="ob-feature">
            <div className="ob-feature__icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z" />
              </svg>
            </div>
            <div className="ob-feature__title">Güvenli Ödeme</div>
            <div className="ob-feature__body">256-bit SSL ve 3D Secure</div>
          </div>
          <div className="ob-feature">
            <div className="ob-feature__icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 7v5l3 2" strokeLinecap="round" />
                <circle cx="12" cy="12" r="9" />
              </svg>
            </div>
            <div className="ob-feature__title">7/24 Destek</div>
            <div className="ob-feature__body">Kesintisiz çağrı merkezi</div>
          </div>
          <div className="ob-feature">
            <div className="ob-feature__icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M3 11l8-8 10 10-8 8z" />
                <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" />
              </svg>
            </div>
            <div className="ob-feature__title">En İyi Fiyat</div>
            <div className="ob-feature__body">Tüm firmaları karşılaştır</div>
          </div>
        </div>

        <p className="ob-home__note">{messages.landing.stepNote}</p>
      </main>

      {calendarOpen && (
        <CalendarSheet
          value={date}
          onClose={() => setCalendarOpen(false)}
          onPick={(iso) => {
            setDate(iso);
            setCalendarOpen(false);
            emitField('date', shortDateTr(iso));
          }}
        />
      )}
      <ToastHost />
    </>
  );
}

function RecentSearches({ onPick }: { onPick: (entry: ReturnType<typeof loadRecent>[number]) => void }) {
  const [items, setItems] = useState<ReturnType<typeof loadRecent>>([]);
  useEffect(() => {
    setItems(loadRecent());
  }, []);
  if (items.length === 0) return null;
  return (
    <div className="ob-recent">
      <div className="ob-recent__title">{messages.landing.recentSearches}</div>
      {items.map((item) => (
        <button
          key={`${item.originId}-${item.destinationId}-${item.at}`}
          type="button"
          className="ob-recent__item"
          onClick={() => onPick(item)}
        >
          <span className="ob-recent__icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            <span className="ob-recent__route">
              {item.originName} → {item.destinationName}
            </span>
            <span className="ob-recent__meta">
              {shortDateTr(item.date)} · {item.passengers} {messages.landing.passengerSingular}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function loadRecent() {
  // Local import avoids a circular dependency between the page and the helper.
  const raw = typeof window === 'undefined' ? null : window.localStorage.getItem('obilet_recent_searches');
  if (!raw) return [] as Array<{
    originId: string;
    originName: string;
    destinationId: string;
    destinationName: string;
    date: string;
    passengers: number;
    at: number;
  }>;
  try {
    const parsed = JSON.parse(raw) as Array<{
      originId: string;
      originName: string;
      destinationId: string;
      destinationName: string;
      date: string;
      passengers: number;
      at: number;
    }>;
    return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
  } catch {
    return [];
  }
}

/** Site entry point: `/` renders the landing form and the funnel provider. */
export function formatPassengerLabel(count: number): string {
  return format(messages.sms.countdown, { mm: '00', ss: String(count).padStart(2, '0') });
}

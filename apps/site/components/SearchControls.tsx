'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { messages } from '@obilet/shared';
import { findProvinceById, readRecentSearches, searchProvinces, type Province, type RecentSearch } from '@/lib/cities';

const MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];
const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function istanbulTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function isoAddDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function longDateTr(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  }).format(dt);
}

export function shortDateTr(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
}

interface CityFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onSelect: (province: Province) => void;
  results: Province[];
  onQueryChange: (query: string) => void;
  invalid?: boolean;
  testId?: string;
}

export function CityField({
  label,
  placeholder,
  value,
  onSelect,
  results,
  onQueryChange,
  invalid,
  testId,
}: CityFieldProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const recent = useMemo<RecentSearch[]>(() => readRecentSearches(), [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const options = results.length > 0 ? results : [];

  return (
    <div className={`ob-locfield${open ? ' ob-locfield--focus' : ''}`} ref={wrapRef}>
      <label htmlFor={testId}>{label}</label>
      <input
        id={testId}
        data-testid={testId}
        type="search"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid ? 'true' : 'false'}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onQueryChange(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((i) => Math.min(i + 1, Math.max(0, options.length - 1)));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (event.key === 'Enter' && open && options[active]) {
            event.preventDefault();
            onSelect(options[active]);
            setOpen(false);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open && (
        <div className="ob-suggest" role="listbox">
          {options.length === 0 && recent.length > 0 && (
            <>
              <div className="ob-suggest__head">{messages.landing.recentSearches}</div>
              {recent.map((item) => (
                <button
                  key={`${item.originId}-${item.destinationId}`}
                  type="button"
                  className="ob-suggest__item"
                  onClick={() => {
                    const province = findProvinceById(item.originId);
                    if (province) onSelect(province);
                    setOpen(false);
                  }}
                >
                  <b>{item.originName}</b>
                  <span>{shortDateTr(item.date)}</span>
                </button>
              ))}
            </>
          )}
          {options.length === 0 && recent.length === 0 && (
            <div className="ob-suggest__empty">{messages.validation.cityUnknown}</div>
          )}
          {options.map((province, index) => (
            <button
              key={province.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`ob-suggest__item${index === active ? ' ob-suggest__item--active' : ''}`}
              onMouseEnter={() => setActive(index)}
              onClick={() => {
                onSelect(province);
                setOpen(false);
              }}
            >
              <b>{province.name}</b>
              <span>{province.region}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface CalendarSheetProps {
  value: string;
  onClose: () => void;
  onPick: (iso: string) => void;
}

export function CalendarSheet({ value, onClose, onPick }: CalendarSheetProps) {
  const today = istanbulTodayIso();
  const maxIso = isoAddDays(today, 90);
  const [view, setView] = useState(() => {
    const [y, m] = value.split('-').map(Number);
    return { year: y, month: m - 1 };
  });
  const [selected, setSelected] = useState(value);

  const firstWeekday = (() => {
    const d = new Date(Date.UTC(view.year, view.month, 1));
    return (d.getUTCDay() + 6) % 7;
  })();
  const daysInMonth = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const monthStartIso = `${view.year}-${String(view.month + 1).padStart(2, '0')}-01`;
  const prevDisabled = monthStartIso <= `${today.slice(0, 7)}-01`;

  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isoFor = (day: number) =>
    `${view.year}-${String(view.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return (
    <>
      <div className="ob-sheet-ov" onClick={onClose} />
      <div className="ob-cal" role="dialog" aria-modal="true" aria-label={messages.landing.pickDate}>
        <div className="ob-cal__head">
          <button
            type="button"
            className="ob-cal__nav"
            aria-label={messages.landing.monthPrev}
            disabled={prevDisabled}
            onClick={() =>
              setView((v) => (v.month === 0 ? { year: v.year - 1, month: 11 } : { year: v.year, month: v.month - 1 }))
            }
          >
            ‹
          </button>
          <div className="ob-cal__month">
            {MONTHS[view.month]} {view.year}
          </div>
          <button
            type="button"
            className="ob-cal__nav"
            aria-label={messages.landing.monthNext}
            onClick={() =>
              setView((v) => (v.month === 11 ? { year: v.year + 1, month: 0 } : { year: v.year, month: v.month + 1 }))
            }
          >
            ›
          </button>
        </div>
        <div className="ob-cal__grid">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="ob-cal__wd">
              {wd}
            </div>
          ))}
          {cells.map((day, index) => {
            if (day === null) return <div key={`e${index}`} />;
            const iso = isoFor(day);
            const disabled = iso < today || iso > maxIso;
            return (
              <button
                key={iso}
                type="button"
                className={`ob-cal__day${iso === selected ? ' ob-cal__day--sel' : ''}${iso === today && iso !== selected ? ' ob-cal__day--today' : ''}`}
                disabled={disabled}
                onClick={() => setSelected(iso)}
                aria-label={iso}
              >
                {day}
              </button>
            );
          })}
        </div>
        <div className="ob-cal__foot">
          <button type="button" className="ob-cal__cancel" onClick={onClose}>
            {messages.common.cancel}
          </button>
          <button type="button" className="ob-cal__apply" onClick={() => onPick(selected)}>
            {messages.common.continue}
          </button>
        </div>
      </div>
    </>
  );
}

/** 1–4 passenger stepper, matching the obilet pax-template range. */
export function PassengerStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="ob-paxrow">
      <div>
        <div className="ob-paxrow__label">{messages.landing.passengersLabel}</div>
        <div className="ob-paxrow__value">
          {value} {messages.landing.passengerSingular}
        </div>
      </div>
      <div className="ob-stepper">
        <button
          type="button"
          aria-label="Yolcu azalt"
          disabled={value <= 1}
          onClick={() => onChange(Math.max(1, value - 1))}
        >
          −
        </button>
        <span className="ob-stepper__count">{value}</span>
        <button
          type="button"
          aria-label="Yolcu artır"
          disabled={value >= 4}
          onClick={() => onChange(Math.min(4, value + 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function useCitySearch() {
  const [query, setQuery] = useState('');
  const originResults = useMemo(() => searchProvinces(query, 7).map((m) => m.province), [query]);
  const destinationResults = originResults;
  return {
    originQuery: query,
    setOriginQuery: setQuery,
    destinationQuery: query,
    setDestinationQuery: setQuery,
    originResults,
    destinationResults,
  };
}

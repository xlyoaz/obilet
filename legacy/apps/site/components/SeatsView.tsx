'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, messages, trCurrency, type TripDto } from '@obilet/shared';
import { api } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { SiteHeader, stepTitle } from '@/components/SiteHeader';
import { ToastHost } from '@/components/ToastHost';

interface SeatCell {
  seat: number;
  row: number;
  col: number;
  status: 'free' | 'sold' | 'female';
}

/**
 * Builds the deterministic seat grid from the trip's live availability:
 * 2+2 (2 seats, aisle, 2 seats) or 2+1 (2 seats, aisle, 1 seat).
 */
export function buildSeatGrid(trip: TripDto): { cells: SeatCell[]; columns: number } {
  const layout = trip.operator.layout === '2+1' ? '2+1' : '2+2';
  const perRow = layout === '2+1' ? 3 : 4;
  const rows = Math.ceil(trip.totalSeats / perRow);
  const sold = new Set(trip.soldSeats);
  const female = new Set(trip.femaleSeats);
  const cells: SeatCell[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < perRow; col += 1) {
      const seat = row * perRow + col + 1;
      if (seat > trip.totalSeats) continue;
      cells.push({
        seat,
        row,
        col,
        status: sold.has(seat) ? 'sold' : female.has(seat) ? 'female' : 'free',
      });
    }
  }
  return { cells, columns: perRow };
}

export function SeatsView() {
  const router = useRouter();
  const { state, notify, emitField, refresh } = useFunnel();
  const trip = state?.draft?.trip as TripDto | null | undefined;
  const passengers = state?.draft?.search?.passengers ?? 1;
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const grid = useMemo(() => (trip ? buildSeatGrid(trip) : { cells: [], columns: 4 }), [trip]);

  const toggle = useCallback(
    (cell: SeatCell) => {
      if (cell.status === 'sold') return;
      setSelected((current) => {
        if (current.includes(cell.seat)) {
          const next = current.filter((s) => s !== cell.seat);
          emitField('seats', next.join(','));
          return next;
        }
        if (current.length >= passengers) {
          notify(format(messages.seats.maxNote, { n: passengers }));
          return current;
        }
        const next = [...current, cell.seat].sort((a, b) => a - b);
        emitField('seats', next.join(','));
        return next;
      });
    },
    [emitField, notify, passengers],
  );

  const confirm = useCallback(async () => {
    if (!trip) return;
    if (selected.length === 0) {
      notify(messages.validation.seatRequired);
      return;
    }
    setBusy(true);
    try {
      await api('/me/seats', { method: 'POST', body: { seats: selected } });
      await refresh();
      router.push('/yolcu');
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, [notify, refresh, router, selected, trip]);

  if (!trip) {
    return (
      <>
        <SiteHeader stepLabel={stepTitle('SEATS')} showBack onBack={() => router.push('/seferler')} />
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

  const total = Math.round(trip.price * Math.max(1, selected.length) * 100) / 100;
  const columns = grid.columns;
  const rows: SeatCell[][] = [];
  for (const cell of grid.cells) {
    if (!rows[cell.row]) rows[cell.row] = [];
    rows[cell.row][cell.col] = cell;
  }

  return (
    <>
      <SiteHeader stepLabel={stepTitle('SEATS')} showBack onBack={() => router.push('/operator')} />
      <main className="ob-page">
        <div className="ob-seatcard">
          <div className="ob-seat__top">
            <div className="ob-seat__toprow">
              <img src={trip.operator.logo} alt={trip.operator.name} width={90} height={34} />
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--ob-head)' }}>{trip.operator.name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--ob-muted)', marginTop: 3 }}>
                  {trip.origin.name} → {trip.destination.name}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--ob-head)' }}>{trCurrency(trip.price)}</div>
                <div style={{ fontSize: 11.5, color: 'var(--ob-muted)' }}>{messages.trips.perPerson}</div>
              </div>
            </div>
          </div>

          <div className="ob-seat__note">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a9298" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8h.01M11 12h1v4h1" strokeLinecap="round" />
            </svg>
            <span>
              {format(messages.seats.maxNote, { n: passengers })} {messages.seats.genderRule}
            </span>
          </div>

          <div className="ob-legend">
            <span className="ob-legend__item">
              <span className="ob-legend__swatch" /> {messages.seats.free}
            </span>
            <span className="ob-legend__item">
              <span className="ob-legend__swatch ob-legend__swatch--sold" /> {messages.seats.sold}
            </span>
            <span className="ob-legend__item">
              <span className="ob-legend__swatch ob-legend__swatch--female" /> {messages.seats.female}
            </span>
            <span className="ob-legend__item">
              <span className="ob-legend__swatch ob-legend__swatch--sel" /> {messages.seats.selected}
            </span>
          </div>

          <div className="ob-bus">
            <div className="ob-chassis">
              <div className="ob-nose">
                <div className="ob-wheel" />
              </div>
              <div className="ob-deck">
                {renderDeck(rows, columns, selected, toggle)}
              </div>
            </div>
          </div>

          <div className="ob-selbar">
            <div className="ob-selbar__left">
              <div className="ob-selbar__label">{messages.seats.selectedSeats}</div>
              <div className="ob-selbar__chips">
                {selected.length === 0 && (
                  <span style={{ fontSize: 13, color: 'var(--ob-muted)' }}>{messages.seats.noSeat}</span>
                )}
                {selected.map((seat) => (
                  <span key={seat} className="ob-seatchip">
                    {seat}
                  </span>
                ))}
              </div>
              <div className="ob-selbar__label" style={{ marginTop: 12 }}>
                {messages.seats.total}
              </div>
              <div className="ob-seat__total">{trCurrency(total)}</div>
            </div>
            <button type="button" className="ob-seat__cta" disabled={busy || selected.length === 0} onClick={() => void confirm()}>
              {busy ? <span className="ob-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : messages.seats.confirm}
            </button>
          </div>
        </div>
      </main>
      <ToastHost />
    </>
  );
}

function renderDeck(
  rows: SeatCell[][],
  columns: number,
  selected: number[],
  toggle: (cell: SeatCell) => void,
): React.ReactNode {
  // Column groups mirror the obilet layout column ordering (2 | aisle | 2).
  const groups: number[][] =
    columns === 4
      ? [
          [0, 1],
          [2, 3],
        ]
      : [
          [0, 1],
          [2],
        ];

  return (
    <div style={{ display: 'flex', gap: 9 }}>
      {groups.map((group, groupIndex) => (
        <div key={groupIndex} className="ob-seatcol">
          {rows.map((row, rowIndex) => (
            <div key={rowIndex} style={{ display: 'flex', gap: 9 }}>
              {group.map((col) => {
                const cell = row?.[col];
                if (!cell) return <span key={`${rowIndex}-${col}`} style={{ width: 41, height: 37 }} />;
                const isSelected = selected.includes(cell.seat);
                const cls = isSelected
                  ? ' ob-seat--sel'
                  : cell.status === 'sold'
                    ? ' ob-seat--sold'
                    : cell.status === 'female'
                      ? ' ob-seat--female'
                      : '';
                return (
                  <button
                    key={cell.seat}
                    type="button"
                    className={`ob-seat${cls}`}
                    disabled={cell.status === 'sold'}
                    aria-pressed={isSelected}
                    aria-label={format(messages.seats.seatNo, { n: cell.seat })}
                    onClick={() => toggle(cell)}
                  >
                    {cell.seat}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

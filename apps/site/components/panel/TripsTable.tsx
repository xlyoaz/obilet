'use client';

import { useCallback, useEffect, useState } from 'react';
import { messages, trCurrency } from '@obilet/shared';
import { adminApi } from '@/lib/admin';

interface TripRow {
  id: string;
  operator: string;
  operatorLogo: string;
  origin: string;
  destination: string;
  departureAt: string;
  arrivalAt: string;
  price: number;
  totalSeats: number;
  availableSeats: number;
  layout: string;
  source: string;
}

export function TripsTable() {
  const [rows, setRows] = useState<TripRow[]>([]);
  const [date, setDate] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (date) params.set('date', date);
      const payload = await adminApi<{ trips: TripRow[] }>(`/trips?${params.toString()}`);
      setRows(payload.trips);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void load();
  }, [load]);

  const time = (iso: string) =>
    new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(
      new Date(iso),
    );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold text-white">{messages.admin.trips.title}</h1>
          <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">{rows.length} sefer</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            className="panel-input max-w-[170px]"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <button type="button" className="panel-btn" onClick={() => void load()}>
            ⟳ {messages.admin.trips.refresh}
          </button>
        </div>
      </header>

      <div className="panel-card panel-scroll">
        <table className="panel-table">
          <thead>
            <tr>
              <th>{messages.admin.trips.operator}</th>
              <th>{messages.admin.trips.route}</th>
              <th>{messages.admin.trips.depart}</th>
              <th>{messages.admin.trips.arrive}</th>
              <th>{messages.admin.trips.price}</th>
              <th>{messages.admin.trips.seats}</th>
              <th>{messages.admin.trips.seatPlan}</th>
              <th>{messages.admin.trips.source}</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#8b9aab]">
                  {messages.common.loading}
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#8b9aab]">
                  {messages.admin.trips.empty}
                </td>
              </tr>
            )}
            {rows.slice(0, 200).map((row) => (
              <tr key={row.id}>
                <td>
                  <span className="flex items-center gap-2">
                    <img src={row.operatorLogo} alt="" width={40} height={18} style={{ objectFit: 'contain' }} />
                    <span className="truncate">{row.operator}</span>
                  </span>
                </td>
                <td className="truncate">
                  {row.origin} → {row.destination}
                </td>
                <td className="panel-mono">{time(row.departureAt)}</td>
                <td className="panel-mono">{time(row.arrivalAt)}</td>
                <td className="tabular-nums">{trCurrency(row.price)}</td>
                <td className="tabular-nums">
                  {row.availableSeats}/{row.totalSeats}
                </td>
                <td>
                  <span className="panel-badge panel-badge--step">{row.layout}</span>
                </td>
                <td className="text-[11px] text-[#7f8fa1]">{row.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

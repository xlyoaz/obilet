'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { messages, STEP_LABELS_TR, type SessionDto, type Step } from '@/lib/shared';
import { adminApi, durationTr, useNow } from '@/lib/admin';

interface Row extends SessionDto {
  ipMasked: string;
  cardMasked: string | null;
  cardBrand: string | null;
  importBank: string | null;
}

type SortKey = 'createdAt' | 'step' | 'duration' | 'lastSeen';

const FLAG_FALLBACK = '🏳️';

function flagFor(code: string | null): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return FLAG_FALLBACK;
  const base = 0x1f1e6;
  return code
    .toUpperCase()
    .split('')
    .map((c) => String.fromCodePoint(base + (c.charCodeAt(0) - 65)))
    .join('');
}

export function SessionsTable({
  onOpen,
  liveUpdates,
}: {
  onOpen: (id: string) => void;
  liveUpdates: SessionDto[];
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [stepFilter, setStepFilter] = useState<string>('');
  const [countryFilter, setCountryFilter] = useState<string>('');
  const [deviceFilter, setDeviceFilter] = useState<string>('');
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [cardOnly, setCardOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('createdAt');
  const now = useNow(1000);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (stepFilter) params.set('step', stepFilter);
      if (countryFilter) params.set('country', countryFilter);
      if (deviceFilter) params.set('device', deviceFilter);
      if (onlineOnly) params.set('online', '1');
      if (cardOnly) params.set('hasCard', '1');
      const payload = await adminApi<{ sessions: Row[] }>(`/sessions?${params.toString()}`);
      setRows(payload.sessions);
    } catch {
      /* keep previous data */
    } finally {
      setLoading(false);
    }
  }, [cardOnly, countryFilter, deviceFilter, onlineOnly, stepFilter]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  // Live stream deltas patch existing rows and insert genuinely new ones.
  useEffect(() => {
    if (liveUpdates.length === 0) return;
    setRows((current) => {
      const next = [...current];
      const index = new Map(next.map((row, i) => [row.id, i]));
      for (const update of liveUpdates) {
        const i = index.get(update.id);
        if (i !== undefined) {
          // Preserve admin-only enrichment fields from the list payload.
          next[i] = { ...next[i], ...update, ipMasked: next[i].ipMasked, cardMasked: next[i].cardMasked, importBank: next[i].importBank };
          continue;
        }
        next.unshift({
          ...update,
          ipMasked: update.ip,
          cardMasked: null,
          cardBrand: null,
          importBank: null,
        } as Row);
        index.set(update.id, 0);
      }
      return next.slice(0, 200);
    });
  }, [liveUpdates]);

  const countries = useMemo(() => {
    const set = new Set(rows.map((r) => r.country).filter((c): c is string => Boolean(c)));
    return [...set].sort((a, b) => a.localeCompare(b, 'tr'));
  }, [rows]);

  const devices = useMemo(() => {
    const set = new Set(rows.map((r) => r.device).filter(Boolean));
    return [...set].sort((a, b) => a.localeCompare(b, 'tr'));
  }, [rows]);

  const sorted = useMemo(() => {
    const copy = [...rows];
    switch (sort) {
      case 'step':
        return copy.sort((a, b) => a.step.localeCompare(b.step));
      case 'duration':
        return copy.sort((a, b) => b.totalDurationMs - a.totalDurationMs);
      case 'lastSeen':
        return copy.sort((a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime());
      default:
        return copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
  }, [rows, sort]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold text-white">{messages.admin.sessions.title}</h1>
          <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">
            {sorted.length} {messages.admin.sessions.title.toLowerCase()} · {messages.admin.sessions.online}:{' '}
            {sorted.filter((r) => r.isOnline).length}
          </p>
        </div>
        <button type="button" className="panel-btn" onClick={() => void load()}>
          ⟳ {messages.admin.trips.refresh}
        </button>
      </header>

      <div className="panel-card flex flex-wrap items-center gap-2 p-2.5">
        <select
          className="panel-input max-w-[170px]"
          value={stepFilter}
          onChange={(event) => setStepFilter(event.target.value)}
          aria-label={messages.admin.sessions.step}
        >
          <option value="">{messages.admin.sessions.all}</option>
          {(Object.keys(STEP_LABELS_TR) as Step[]).map((step) => (
            <option key={step} value={step}>
              {STEP_LABELS_TR[step]}
            </option>
          ))}
        </select>

        <select
          className="panel-input max-w-[150px]"
          value={countryFilter}
          onChange={(event) => setCountryFilter(event.target.value)}
          aria-label={messages.admin.sessions.geo}
        >
          <option value="">{messages.admin.sessions.all}</option>
          {countries.map((country) => (
            <option key={country} value={country}>
              {country}
            </option>
          ))}
        </select>

        <select
          className="panel-input max-w-[140px]"
          value={deviceFilter}
          onChange={(event) => setDeviceFilter(event.target.value)}
          aria-label={messages.admin.sessions.device}
        >
          <option value="">{messages.admin.sessions.all}</option>
          {devices.map((device) => (
            <option key={device} value={device}>
              {device}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`panel-btn ${onlineOnly ? 'panel-btn--green' : ''}`}
          onClick={() => setOnlineOnly(!onlineOnly)}
        >
          <span className={`panel-dot ${onlineOnly ? 'panel-dot--on' : 'panel-dot--off'}`} /> {messages.admin.sessions.online}
        </button>

        <button
          type="button"
          className={`panel-btn ${cardOnly ? 'panel-btn--accent' : ''}`}
          onClick={() => setCardOnly(!cardOnly)}
        >
          💳 {messages.admin.sessions.hasCard}
        </button>

        <select
          className="panel-input ml-auto max-w-[170px]"
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          aria-label="Sırala"
        >
          <option value="createdAt">{messages.admin.sessions.created}</option>
          <option value="lastSeen">{messages.admin.sessions.lastSeen}</option>
          <option value="step">{messages.admin.sessions.step}</option>
          <option value="duration">{messages.admin.sessions.duration}</option>
        </select>
      </div>

      <div className="panel-card panel-scroll">
        <table className="panel-table">
          <thead>
            <tr>
              <th>{messages.admin.sessions.id}</th>
              <th>{messages.admin.sessions.ip}</th>
              <th>{messages.admin.sessions.geo}</th>
              <th>{messages.admin.sessions.device}</th>
              <th>{messages.admin.sessions.browser}</th>
              <th>{messages.admin.sessions.os}</th>
              <th>{messages.admin.sessions.referrer}</th>
              <th>{messages.admin.sessions.step}</th>
              <th>{messages.admin.sessions.timeOnStep}</th>
              <th>{messages.admin.sessions.duration}</th>
              <th>{messages.admin.sessions.status}</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={11} className="py-8 text-center text-[#8b9aab]">
                  {messages.common.loading}
                </td>
              </tr>
            )}
            {!loading && sorted.length === 0 && (
              <tr>
                <td colSpan={11} className="py-8 text-center text-[#8b9aab]">
                  {messages.admin.sessions.empty}
                </td>
              </tr>
            )}
            {sorted.map((row) => (
              <tr
                key={row.id}
                data-session={row.id}
                onClick={() => onOpen(row.id)}
                style={{ cursor: 'pointer' }}
              >
                <td className="panel-mono text-[#9fc2e8]">{row.id}</td>
                <td className="panel-mono">{row.ipMasked}</td>
                <td>
                  <span className="mr-1.5" aria-hidden="true">
                    {flagFor(row.countryCode)}
                  </span>
                  <span className="truncate">{row.geo}</span>
                </td>
                <td>{row.device}</td>
                <td className="max-w-[110px] truncate">{row.browser}</td>
                <td className="max-w-[110px] truncate">{row.os}</td>
                <td className="max-w-[130px] truncate text-[#7f8fa1]" title={row.referrer ?? ''}>
                  {row.referrer ?? '—'}
                </td>
                <td>
                  <span className="panel-badge panel-badge--step">{STEP_LABELS_TR[row.step]}</span>
                </td>
                <td className="tabular-nums">{durationTr(now - new Date(row.lastSeenAt).getTime() < row.timeOnStepMs ? row.timeOnStepMs : row.timeOnStepMs)}</td>
                <td className="tabular-nums">{durationTr(row.totalDurationMs)}</td>
                <td>
                  <span className="inline-flex items-center gap-2">
                    <span className={`panel-dot ${row.isOnline ? 'panel-dot--on' : 'panel-dot--off'}`} aria-hidden="true" />
                    <span className="text-[11px] text-[#8b9aab]">
                      {row.isOnline ? messages.admin.sessions.online : messages.admin.sessions.offline}
                    </span>
                    {row.cardMasked && (
                      <span className="panel-badge panel-badge--warn panel-mono">{row.cardMasked}</span>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

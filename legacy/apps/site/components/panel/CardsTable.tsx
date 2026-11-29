'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { messages, STEP_LABELS_TR, type Step } from '@obilet/shared';
import { adminApi, relativeTr, useCopied } from '@/lib/admin';

interface CardRow {
  id: string;
  sessionId: string;
  sessionSlug: string;
  number: string;
  numberMasked: string;
  brand: string;
  bank: string;
  luhnOk: boolean;
  holder: string;
  expiry: string;
  cvv: string;
  flagged: boolean;
  sessionStep: Step;
  ip: string;
  geo: string;
  ua: string;
  createdAt: string;
  status: string;
}

const STATUS_BADGE: Record<string, string> = {
  CARD: 'panel-badge--step',
  SMS1: 'panel-badge--warn',
  SMS2: 'panel-badge--warn',
  '3DS': 'panel-badge--warn',
  APPROVED: 'panel-badge--ok',
  REJECTED: 'panel-badge--bad',
};

export function CardsTable({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const [rows, setRows] = useState<CardRow[]>([]);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [copied, copy] = useCopied();

  useEffect(() => {
    void (async () => {
      try {
        const payload = await adminApi<{ cards: CardRow[] }>('/cards');
        setRows(payload.cards);
      } catch {
        setRows([]);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.holder.toLocaleLowerCase('tr-TR').includes(q) ||
        row.bank.toLocaleLowerCase('tr-TR').includes(q) ||
        row.number.includes(q.replace(/\s/g, '')) ||
        row.sessionId.includes(q),
    );
  }, [query, rows]);

  const toggle = (id: string) => {
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold text-white">{messages.admin.cards.title}</h1>
          <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">{rows.length} kayıt</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            className="panel-input max-w-[240px]"
            placeholder="Kart, isim, banka, oturum ara…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <a className="panel-btn" href="/api/admin/cards/export.csv" target="_blank" rel="noreferrer">
            ⤓ {messages.admin.cards.export}
          </a>
        </div>
      </header>

      <div className="panel-card panel-scroll">
        <table className="panel-table">
          <thead>
            <tr>
              <th>{messages.admin.cards.number}</th>
              <th>{messages.admin.cards.luhn}</th>
              <th>{messages.admin.cards.brand}</th>
              <th>{messages.admin.cards.bank}</th>
              <th>{messages.admin.cards.holder}</th>
              <th>{messages.admin.cards.expiry}</th>
              <th>{messages.admin.cards.cvv}</th>
              <th>{messages.admin.cards.session}</th>
              <th>{messages.admin.cards.ip}</th>
              <th>{messages.admin.cards.geo}</th>
              <th>{messages.admin.cards.status}</th>
              <th>{messages.admin.sessions.created}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={12} className="py-8 text-center text-[#8b9aab]">
                  {messages.admin.cards.empty}
                </td>
              </tr>
            )}
            {filtered.map((row) => {
              const isRevealed = revealed.has(row.id);
              return (
                <tr key={row.id}>
                  <td>
                    <span className="flex items-center gap-1.5">
                      <span className="panel-mono text-[#e6edf3]" title={row.ua}>
                        {isRevealed ? formatCard(row.number) : row.numberMasked}
                      </span>
                      <button
                        type="button"
                        className="panel-btn !px-1.5 !py-0.5 !text-[10px]"
                        onClick={() => toggle(row.id)}
                      >
                        {isRevealed ? messages.admin.cards.mask : messages.admin.cards.unmask}
                      </button>
                      <button
                        type="button"
                        className="panel-btn !px-1.5 !py-0.5 !text-[10px]"
                        onClick={() => copy(row.number, row.id)}
                      >
                        {copied === row.id ? '✓' : '⧉'}
                      </button>
                    </span>
                  </td>
                  <td>
                    <span className={`panel-badge ${row.luhnOk ? 'panel-badge--ok' : 'panel-badge--bad'}`}>
                      {row.luhnOk ? '✓' : '✕'}
                    </span>
                  </td>
                  <td>{row.brand}</td>
                  <td className="max-w-[130px] truncate">{row.bank}</td>
                  <td className="max-w-[150px] truncate">{row.holder}</td>
                  <td className="panel-mono">{row.expiry}</td>
                  <td className="panel-mono">{isRevealed ? row.cvv : '•••'}</td>
                  <td>
                    <button
                      type="button"
                      className="panel-mono text-[#9fc2e8] underline-offset-2 hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenSession(row.sessionId);
                      }}
                    >
                      {row.sessionId}
                    </button>
                  </td>
                  <td className="panel-mono">{row.ip}</td>
                  <td className="max-w-[130px] truncate">{row.geo}</td>
                  <td>
                    <span className={`panel-badge ${STATUS_BADGE[row.status] ?? 'panel-badge--step'}`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="text-[11px] text-[#7f8fa1]">{relativeTr(row.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatCard(digits: string): string {
  return (digits.match(/.{1,4}/g) ?? []).join(' ');
}

export const cardStatusLabels = messages.admin.cards;
export const cardStepLabels = STEP_LABELS_TR;

'use client';

import { useCallback, useEffect, useState } from 'react';
import { messages } from '@obilet/shared';
import { adminApi, relativeTr } from '@/lib/admin';

interface TgRow {
  id: string;
  sessionId: string | null;
  direction: 'IN' | 'OUT';
  chatId: string;
  topicId: number | null;
  text: string;
  button: string | null;
  status: string;
  error: string | null;
  createdAt: string;
  sentAt: string | null;
}

export function TelegramLogTable({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const [rows, setRows] = useState<TgRow[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const payload = await adminApi<{ messages: TgRow[] }>('/telegram');
      setRows(payload.messages);
    } catch {
      setRows([]);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 8000);
    return () => clearInterval(timer);
  }, [load]);

  const retry = useCallback(
    async (id: string) => {
      setBusy(id);
      try {
        await adminApi(`/telegram/${id}/retry`, { method: 'POST' });
        await load();
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold text-white">{messages.admin.telegramLog.title}</h1>
          <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">{rows.length} mesaj</p>
        </div>
        <button type="button" className="panel-btn" onClick={() => void load()}>
          ⟳ {messages.admin.trips.refresh}
        </button>
      </header>

      <div className="space-y-1.5">
        {rows.length === 0 && (
          <div className="panel-card px-4 py-8 text-center text-[12px] text-[#8b9aab]">{messages.admin.telegramLog.empty}</div>
        )}
        {rows.map((row) => (
          <div key={row.id} className="panel-card px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`panel-badge ${row.direction === 'OUT' ? 'panel-badge--step' : 'panel-badge--ok'}`}
              >
                {row.direction === 'OUT'
                  ? `→ ${messages.admin.telegramLog.outbound}`
                  : `← ${messages.admin.telegramLog.inbound}`}
              </span>
              {row.sessionId && (
                <button
                  type="button"
                  className="panel-mono text-[11.5px] text-[#9fc2e8] hover:underline"
                  onClick={() => onOpenSession(row.sessionId!)}
                >
                  {row.sessionId}
                </button>
              )}
              <span className="panel-mono text-[10.5px] text-[#6f7f90]">
                chat {row.chatId}
                {row.topicId ? ` · topic ${row.topicId}` : ''}
              </span>
              {row.button && <span className="panel-badge panel-badge--warn">{row.button}</span>}
              <span
                className={`panel-badge ${
                  row.status === 'SENT'
                    ? 'panel-badge--ok'
                    : row.status === 'FAILED'
                      ? 'panel-badge--bad'
                      : 'panel-badge--warn'
                }`}
              >
                {row.status === 'SENT'
                  ? messages.admin.telegramLog.sent
                  : row.status === 'FAILED'
                    ? messages.admin.telegramLog.failed
                    : messages.admin.telegramLog.pending}
              </span>
              <span className="ml-auto text-[11px] text-[#7f8fa1]">{relativeTr(row.createdAt)}</span>
              {row.status === 'FAILED' && (
                <button
                  type="button"
                  className="panel-btn !px-2 !py-1 !text-[10.5px]"
                  disabled={busy === row.id}
                  onClick={() => void retry(row.id)}
                >
                  ↻ {messages.admin.telegramLog.retry}
                </button>
              )}
              <button
                type="button"
                className="panel-btn !px-2 !py-1 !text-[10.5px]"
                onClick={() => setExpanded(expanded === row.id ? null : row.id)}
              >
                {expanded === row.id ? '▲' : '▼'}
              </button>
            </div>
            <div className="mt-1 truncate text-[11.5px] text-[#c4d2df]">
              {row.text.replace(/<\/?[^>]+>/g, '').slice(0, 140)}
            </div>
            {expanded === row.id && (
              <pre className="panel-scroll mt-2 max-h-[240px] overflow-auto whitespace-pre-wrap rounded-[7px] border border-[#1a232e] bg-[#0e141b] p-2.5 text-[11px] text-[#c4d2df]">
                {row.text}
              </pre>
            )}
            {row.error && <div className="mt-1 text-[10.5px] text-[#ef8b8b]">{row.error}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

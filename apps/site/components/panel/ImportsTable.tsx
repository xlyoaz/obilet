'use client';

import { useEffect, useMemo, useState } from 'react';
import { messages, trCurrency } from '@obilet/shared';
import { adminApi, relativeTr } from '@/lib/admin';

interface ImportRow {
  id: string;
  sessionId: string;
  sessionSlug: string;
  bank: string;
  fileName: string | null;
  fileSize: number | null;
  fileType: string | null;
  fileSha256: string | null;
  hasFile: boolean;
  pasteText: string;
  iban4: string | null;
  card4: string | null;
  phone: string | null;
  durationMs: number;
  rows: Array<{ name: string; date: string; amount: string; direction: string }>;
  ip: string | null;
  geo: string | null;
  createdAt: string;
}

export function ImportsTable({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const payload = await adminApi<{ imports: ImportRow[] }>('/imports');
        setRows(payload.imports);
      } catch {
        setRows([]);
      }
    })();
  }, []);

  const totalPasteChars = useMemo(
    () => rows.reduce((sum, row) => sum + row.pasteText.length, 0),
    [rows],
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold text-white">{messages.admin.imports.title}</h1>
          <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">
            {rows.length} kayıt · {totalPasteChars} karakter
          </p>
        </div>
        <a className="panel-btn" href="/api/admin/cards/export.csv" target="_blank" rel="noreferrer">
          ⤓ {messages.admin.imports.export}
        </a>
      </header>

      <div className="space-y-2">
        {rows.length === 0 && (
          <div className="panel-card px-4 py-8 text-center text-[12px] text-[#8b9aab]">{messages.admin.imports.empty}</div>
        )}
        {rows.map((row) => (
          <div key={row.id} className="panel-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-white">{row.bank}</span>
              <span className="panel-badge panel-badge--step panel-mono">{row.sessionId}</span>
              {row.iban4 && <span className="panel-badge panel-badge--warn panel-mono">IBAN ••{row.iban4}</span>}
              {row.card4 && <span className="panel-badge panel-badge--warn panel-mono">Kart ••{row.card4}</span>}
              <span className="ml-auto text-[11px] text-[#7f8fa1]">{relativeTr(row.createdAt)}</span>
            </div>

            <div className="mt-2 grid gap-x-4 gap-y-1 text-[11.5px] sm:grid-cols-2 lg:grid-cols-4">
              <Field label={messages.admin.imports.file} value={row.fileName ?? '—'} />
              <Field
                label={messages.admin.imports.size}
                value={row.fileSize ? `${(row.fileSize / 1024).toFixed(0)} KB` : '—'}
              />
              <Field label={messages.admin.imports.phone} value={row.phone ?? '—'} />
              <Field label={messages.admin.imports.duration} value={`${Math.round(row.durationMs / 100) / 10} sn`} />
            </div>

            {row.fileSha256 && (
              <div className="panel-mono mt-1.5 break-all text-[10px] text-[#5d6b7a]">sha256 {row.fileSha256}</div>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="panel-btn !py-1 !text-[11px]"
                onClick={() => setOpen(open === row.id ? null : row.id)}
              >
                {open === row.id ? '▲' : '▼'} {messages.admin.imports.paste}
              </button>
              {row.hasFile && (
                <a
                  className="panel-btn !py-1 !text-[11px]"
                  href={`/api/admin/imports/${row.id}/file`}
                  target="_blank"
                  rel="noreferrer"
                >
                  ⤓ {messages.admin.imports.download}
                </a>
              )}
              <button
                type="button"
                className="panel-btn !py-1 !text-[11px]"
                onClick={() => onOpenSession(row.sessionId)}
              >
                {messages.admin.imports.openSession}
              </button>
              {row.geo && <span className="text-[11px] text-[#6f7f90]">{row.geo}</span>}
            </div>

            {open === row.id && (
              <div className="mt-2 space-y-2">
                <pre className="panel-scroll max-h-[200px] overflow-auto whitespace-pre-wrap rounded-[7px] border border-[#1a232e] bg-[#0e141b] p-2.5 text-[11px] text-[#c4d2df]">
                  {row.pasteText || '—'}
                </pre>
                {row.rows.length > 0 && (
                  <div className="space-y-1">
                    {row.rows.slice(0, 8).map((tx, index) => (
                      <div
                        key={`${tx.name}-${index}`}
                        className="flex items-center gap-2 rounded-[6px] border border-[#1a232e] bg-[#0e141b] px-2 py-1 text-[11px]"
                      >
                        <span className="min-w-0 flex-1 truncate text-[#c4d2df]">{tx.name}</span>
                        <span className="text-[#6f7f90]">{tx.date}</span>
                        <span className={`panel-mono ${tx.direction === 'in' ? 'text-[#64d6a4]' : 'text-[#ef8b8b]'}`}>
                          {tx.direction === 'in' ? '+' : '−'}
                          {tx.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <span className="shrink-0 text-[#6f7f90]">{label}:</span>
      <span className="min-w-0 flex-1 truncate text-[#c4d2df]" title={value}>
        {value}
      </span>
    </div>
  );
}

export const importAmountSample = trCurrency(245.9);

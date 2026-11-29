'use client';

import { useEffect, useState } from 'react';
import { messages } from '@obilet/shared';
import { adminApi, relativeTr } from '@/lib/admin';

interface SmsRow {
  id: string;
  sessionId: string;
  sessionSlug: string;
  direction: 'OUT' | 'IN';
  phone: string;
  text: string;
  attempt: number;
  verdict: 'OK' | 'BAD' | null;
  status: string;
  error: string | null;
  createdAt: string;
}

export function SmsLogTable({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const [rows, setRows] = useState<SmsRow[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const payload = await adminApi<{ sms: SmsRow[] }>('/sms');
        setRows(payload.sms);
      } catch {
        setRows([]);
      }
    })();
  }, []);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[19px] font-semibold text-white">{messages.admin.smsLog.title}</h1>
        <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">{rows.length} kayıt</p>
      </header>

      <div className="panel-card panel-scroll">
        <table className="panel-table">
          <thead>
            <tr>
              <th>{messages.admin.smsLog.direction}</th>
              <th>{messages.admin.smsLog.session}</th>
              <th>Telefon</th>
              <th>{messages.admin.smsLog.text}</th>
              <th>Deneme</th>
              <th>{messages.admin.smsLog.status}</th>
              <th>{messages.admin.smsLog.date}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[#8b9aab]">
                  {messages.admin.smsLog.empty}
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <span className={`panel-badge ${row.direction === 'OUT' ? 'panel-badge--step' : 'panel-badge--ok'}`}>
                    {row.direction === 'OUT' ? `→ ${messages.admin.smsLog.outbound}` : `← ${messages.admin.smsLog.inbound}`}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="panel-mono text-[#9fc2e8] hover:underline"
                    onClick={() => onOpenSession(row.sessionId)}
                  >
                    {row.sessionId}
                  </button>
                </td>
                <td className="panel-mono">{row.phone || '—'}</td>
                <td className="max-w-[320px] truncate" title={row.text}>
                  {row.text}
                </td>
                <td>{row.attempt}</td>
                <td>
                  <span
                    className={`panel-badge ${
                      row.verdict === 'OK'
                        ? 'panel-badge--ok'
                        : row.verdict === 'BAD'
                          ? 'panel-badge--bad'
                          : row.status === 'SENT'
                            ? 'panel-badge--ok'
                            : 'panel-badge--warn'
                    }`}
                  >
                    {row.verdict ?? row.status}
                  </span>
                </td>
                <td className="text-[11px] text-[#7f8fa1]">{relativeTr(row.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

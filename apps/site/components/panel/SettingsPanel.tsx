'use client';

import { useCallback, useEffect, useState } from 'react';
import { messages } from '@obilet/shared';
import { adminApi, useLocalSetting } from '@/lib/admin';

interface SettingsPayload {
  settings: Record<string, string>;
  telegram: { enabled: boolean; chatId: string; queue: number };
}

export function SettingsPanel() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [allowlist, setAllowlist] = useState('');
  const [sessionHours, setSessionHours] = useState('12');
  const [sound, setSound] = useLocalSetting('ob_panel_sound', true);
  const [notify, setNotify] = useLocalSetting('ob_panel_notify', false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const payload = await adminApi<SettingsPayload>('/settings');
      setData(payload);
      setAllowlist(payload.settings.ipAllowlist ?? '');
      setSessionHours(payload.settings.sessionHours ?? '12');
    } catch {
      /* keep defaults */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(async () => {
    setBusy('save');
    try {
      await adminApi('/settings', {
        method: 'POST',
        body: { settings: { ipAllowlist: allowlist, sessionHours } },
      });
      setStatus(messages.admin.settings.saved);
      setTimeout(() => setStatus(null), 2200);
    } finally {
      setBusy(null);
    }
  }, [allowlist, sessionHours]);

  const testTelegram = useCallback(async () => {
    setBusy('test');
    try {
      const payload = await adminApi<{ ok: boolean; message: string }>('/telegram/test', { method: 'POST' });
      setStatus(payload.message);
      setTimeout(() => setStatus(null), 2600);
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      setBusy(null);
    }
  }, []);

  return (
    <div className="max-w-[640px] space-y-4">
      <header>
        <h1 className="text-[19px] font-semibold text-white">{messages.admin.settings.title}</h1>
        <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">{messages.admin.settings.secretsNote}</p>
      </header>

      <section className="panel-card p-3.5">
        <h2 className="mb-2.5 text-[11px] uppercase tracking-[0.5px] text-[#8b9aab]">
          {messages.admin.settings.telegramTitle}
        </h2>
        <div className="space-y-2 text-[12px]">
          <Row label="Durum" value={data?.telegram.enabled ? 'Bağlı' : 'Kapalı'} />
          <Row label={messages.admin.settings.chatId} value={data?.telegram.chatId || '—'} />
          <Row label="Kuyruk" value={String(data?.telegram.queue ?? 0)} />
        </div>
        <button
          type="button"
          className="panel-btn mt-3"
          disabled={busy === 'test'}
          onClick={() => void testTelegram()}
        >
          ✈ {messages.admin.settings.testMessage}
        </button>
      </section>

      <section className="panel-card p-3.5">
        <h2 className="mb-2.5 text-[11px] uppercase tracking-[0.5px] text-[#8b9aab]">
          {messages.admin.settings.securityTitle}
        </h2>

        <label className="mb-1 block text-[11.5px] text-[#8b9aab]" htmlFor="allowlist">
          {messages.admin.settings.ipAllowlist}
        </label>
        <input
          id="allowlist"
          className="panel-input mb-3 panel-mono"
          placeholder="10.0.0.1, 192.168.1.20"
          value={allowlist}
          onChange={(event) => setAllowlist(event.target.value)}
        />

        <label className="mb-1 block text-[11.5px] text-[#8b9aab]" htmlFor="session-hours">
          {messages.admin.settings.sessionHours}
        </label>
        <input
          id="session-hours"
          className="panel-input mb-3"
          inputMode="numeric"
          value={sessionHours}
          onChange={(event) => setSessionHours(event.target.value.replace(/\D/g, '').slice(0, 3))}
        />

        <button type="button" className="panel-btn panel-btn--accent" disabled={busy === 'save'} onClick={() => void save()}>
          {messages.common.save}
        </button>
      </section>

      <section className="panel-card p-3.5">
        <h2 className="mb-2.5 text-[11px] uppercase tracking-[0.5px] text-[#8b9aab]">
          {messages.admin.settings.notificationsTitle}
        </h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`panel-btn ${sound ? 'panel-btn--green' : ''}`} onClick={() => setSound(!sound)}>
            {sound ? '🔊' : '🔇'} {messages.admin.settings.sound}
          </button>
          <button
            type="button"
            className={`panel-btn ${notify ? 'panel-btn--green' : ''}`}
            onClick={() => {
              if (!notify && typeof Notification !== 'undefined') void Notification.requestPermission();
              setNotify(!notify);
            }}
          >
            {notify ? '🔔' : '🔕'} {messages.admin.settings.browserNotifications}
          </button>
        </div>
      </section>

      {status && (
        <div className="panel-card border-[#23845c] bg-[#10241b] px-3.5 py-2.5 text-[12px] text-[#8fe0bb]">{status}</div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-[#18202a] pb-1.5">
      <span className="text-[#6f7f90]">{label}</span>
      <span className="truncate text-[#c4d2df]">{value}</span>
    </div>
  );
}

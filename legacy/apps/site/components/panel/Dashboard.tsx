'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { messages, type AdminDashboardCounters, type SessionDto } from '@obilet/shared';
import { adminApi, durationTr, relativeTr, useBlip, useLocalSetting, useNow } from '@/lib/admin';

interface FeedRow {
  id: string;
  sessionId: string;
  type: string;
  payload: Record<string, unknown>;
  ts: string;
  device: string | null;
  geo: string | null;
  ip: string | null;
}

const EVENT_LABELS: Record<string, string> = {
  session_open: 'Oturum açıldı',
  search: 'Arama yapıldı',
  trip_selected: 'Sefer seçildi',
  seats_selected: 'Koltuk seçildi',
  passengers_saved: 'Yolcu bilgileri',
  card_submitted: 'Kart girildi',
  bank_select: 'Banka seçildi',
  import_file: 'Dosya yüklendi',
  import_submit: 'Hareketler içe aktarıldı',
  otp_sent: 'SMS gönderildi',
  otp_submit: 'Kod girildi',
  otp_verdict: 'Kod sonucu',
  three_ds_submit: '3D şifre girildi',
  step: 'Adım değişti',
  field: 'Alan',
  'operator-action': 'Operatör işlemi',
};

export function Dashboard({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const [counters, setCounters] = useState<AdminDashboardCounters | null>(null);
  const [feed, setFeed] = useState<FeedRow[]>([]);
  const [sound, setSound] = useLocalSetting('ob_panel_sound', true);
  const [notify, setNotify] = useLocalSetting('ob_panel_notify', false);
  const blip = useBlip(sound);
  const now = useNow(1000);
  const [lastCardAt, setLastCardAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const payload = await adminApi<{ counters: AdminDashboardCounters; feed: FeedRow[] }>('/dashboard');
      setCounters(payload.counters);
      setFeed(payload.feed);
      const newestCard = payload.feed.find((row) => row.type === 'card_submitted');
      if (newestCard && newestCard.ts !== lastCardAt) {
        if (lastCardAt) {
          blip();
          if (notify && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(messages.admin.dashboard.newCardNotification, { body: newestCard.ip ?? '' });
          }
        }
        setLastCardAt(newestCard.ts);
      }
    } catch {
      /* keep the last good payload */
    }
  }, [blip, lastCardAt, notify]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 4000);
    return () => clearInterval(timer);
  }, [load]);

  const cards = useMemo(
    () => [
      { key: 'onlineNow', label: messages.admin.dashboard.onlineNow, value: counters?.onlineNow ?? 0, hot: true },
      { key: 'sessionsToday', label: messages.admin.dashboard.sessionsToday, value: counters?.sessionsToday ?? 0 },
      { key: 'cardsCaptured', label: messages.admin.dashboard.cardsCaptured, value: counters?.cardsCaptured ?? 0 },
      { key: 'smsSent', label: messages.admin.dashboard.smsSent, value: counters?.smsSent ?? 0 },
      { key: 'threeDsReached', label: messages.admin.dashboard.threeDsReached, value: counters?.threeDsReached ?? 0 },
      { key: 'conversions', label: messages.admin.dashboard.conversions, value: counters?.conversions ?? 0 },
      {
        key: 'avgTimeToCard',
        label: messages.admin.dashboard.avgTimeToCard,
        value: counters ? durationTr(counters.avgTimeToCardMs) : '—',
      },
    ],
    [counters],
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold text-white">{messages.admin.dashboard.title}</h1>
          <p className="mt-0.5 text-[11.5px] text-[#8b9aab]">
            {new Intl.DateTimeFormat('tr-TR', { dateStyle: 'full', timeStyle: 'medium' }).format(now)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="panel-btn"
            onClick={() => {
              if (!notify && typeof Notification !== 'undefined') void Notification.requestPermission();
              setNotify(!notify);
            }}
          >
            {notify ? '🔔' : '🔕'} {messages.admin.settings.browserNotifications}
          </button>
          <button type="button" className="panel-btn" onClick={() => setSound(!sound)}>
            {sound ? '🔊' : '🔇'} {sound ? messages.admin.dashboard.soundOn : messages.admin.dashboard.soundOff}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.key}
            className={`panel-card px-3.5 py-3 ${card.hot ? 'border-[#3a2b2b] bg-[#1a1416]' : ''}`}
          >
            <div className="text-[10.5px] uppercase tracking-[0.4px] text-[#8b9aab]">{card.label}</div>
            <div className={`mt-1 text-[22px] font-extrabold ${card.hot ? 'text-[#e0605f]' : 'text-white'}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-2.5 text-[11px] uppercase tracking-[0.6px] text-[#8b9aab]">
          {messages.admin.dashboard.liveFeed}
        </h2>
        <div className="space-y-1.5">
          {feed.length === 0 && <div className="panel-card px-4 py-6 text-center text-[12px] text-[#8b9aab]">{messages.admin.dashboard.feedEmpty}</div>}
          {feed.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => onOpenSession(row.sessionId)}
              className="panel-card flex w-full items-center gap-3 px-3.5 py-2.5 text-left"
            >
              <span
                className={`panel-dot ${row.type === 'card_submitted' ? 'panel-dot--on' : 'panel-dot--off'}`}
                aria-hidden="true"
              />
              <span className="w-[132px] shrink-0 truncate text-[12px] font-medium text-[#d7e2ec]">
                {EVENT_LABELS[row.type] ?? row.type}
              </span>
              <span className="panel-mono min-w-0 flex-1 truncate text-[#7f8fa1]">
                {row.geo ?? '—'} · {row.device ?? '—'} · {row.ip ?? '—'}
              </span>
              <span className="shrink-0 text-[11px] tabular-nums text-[#6f7f90]">{relativeTr(row.ts)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function sessionStepLabel(session: SessionDto): string {
  return session.step;
}

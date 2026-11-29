'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { messages, STEP_LABELS_TR, type SessionDto } from '@/lib/shared';
import { AdminSocket } from '@/lib/socket';
import { adminApi, useAdminUser } from '@/lib/admin';
import { LoginGate } from '@/components/panel/LoginGate';
import { Dashboard } from '@/components/panel/Dashboard';
import { SessionsTable } from '@/components/panel/SessionsTable';
import { SessionDetail } from '@/components/panel/SessionDetail';
import { CardsTable } from '@/components/panel/CardsTable';
import { ImportsTable } from '@/components/panel/ImportsTable';
import { SmsLogTable } from '@/components/panel/SmsLogTable';
import { TelegramLogTable } from '@/components/panel/TelegramLogTable';
import { TripsTable } from '@/components/panel/TripsTable';
import { SettingsPanel } from '@/components/panel/SettingsPanel';

type Tab = 'dashboard' | 'sessions' | 'cards' | 'imports' | 'sms' | 'telegram' | 'trips' | 'settings';

const TABS: Array<{ key: Tab; label: string; icon: React.ReactNode }> = [
  { key: 'dashboard', label: messages.admin.nav.dashboard, icon: <IconDashboard /> },
  { key: 'sessions', label: messages.admin.nav.sessions, icon: <IconSessions /> },
  { key: 'cards', label: messages.admin.nav.cards, icon: <IconCard /> },
  { key: 'imports', label: messages.admin.nav.imports, icon: <IconImport /> },
  { key: 'sms', label: messages.admin.nav.sms, icon: <IconSms /> },
  { key: 'telegram', label: messages.admin.nav.telegram, icon: <IconTelegram /> },
  { key: 'trips', label: messages.admin.nav.trips, icon: <IconBus /> },
  { key: 'settings', label: messages.admin.nav.settings, icon: <IconGear /> },
];

export function PanelApp() {
  const { user, loading, refresh } = useAdminUser();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [openSession, setOpenSession] = useState<string | null>(null);
  const [live, setLive] = useState<SessionDto[]>([]);
  const [connection, setConnection] = useState<'connecting' | 'online' | 'offline'>('connecting');
  const socketRef = useRef<AdminSocket | null>(null);

  const pushLive = useCallback((session: SessionDto) => {
    setLive((current) => [session, ...current.filter((s) => s.id !== session.id)].slice(0, 60));
  }, []);

  useEffect(() => {
    if (!user) return;
    const socket = new AdminSocket();
    socketRef.current = socket;
    const offStatus = socket.onStatus(setConnection);
    const off = socket.on((message) => {
      if (message.t === 'session:new' || message.t === 'session:update') pushLive(message.session);
      if (message.t === 'presence') {
        setLive((current) =>
          current.map((s) => (s.id === message.sessionId ? { ...s, isOnline: message.online, lastSeenAt: message.ts } : s)),
        );
      }
    });
    socket.connect(openSession);
    return () => {
      off();
      offStatus();
      socket.close();
      socketRef.current = null;
    };
  }, [openSession, pushLive, user]);

  const logout = useCallback(async () => {
    await adminApi('/logout', { method: 'POST' }).catch(() => undefined);
    await refresh();
  }, [refresh]);

  const open = useCallback((id: string) => {
    setOpenSession(id);
    setTab('sessions');
  }, []);

  const stepCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const session of live) map.set(session.step, (map.get(session.step) ?? 0) + 1);
    return map;
  }, [live]);

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <span className="ob-spinner" />
      </div>
    );
  }

  if (!user) {
    return <LoginGate onSuccess={() => void refresh()} />;
  }

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[208px] shrink-0 flex-col border-r border-[#1a232e] bg-[#10151c] p-3 lg:flex">
        <div className="mb-5 flex items-center gap-2.5 px-1 py-1">
          <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#d23b38] text-[14px] font-extrabold text-white">
            o
          </span>
          <div className="min-w-0">
            <div className="truncate text-[12px] font-extrabold tracking-[0.5px] text-white">
              {messages.admin.brand}
            </div>
            <div className="truncate text-[10px] text-[#6f7f90]">{user.email}</div>
          </div>
        </div>

        <nav className="space-y-1">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`panel-nav-item ${tab === item.key ? 'panel-nav-item--on' : ''}`}
              onClick={() => {
                setTab(item.key);
                if (item.key !== 'sessions') setOpenSession(null);
              }}
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {item.key === 'sessions' && live.length > 0 && (
                <span className="panel-badge panel-badge--step">{live.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-2">
          <div className="px-1 text-[10px] uppercase tracking-[0.4px] text-[#5d6b7a]">Adımlar</div>
          <div className="flex flex-wrap gap-1 px-1">
            {[...stepCounts.entries()].slice(0, 6).map(([step, count]) => (
              <span key={step} className="panel-badge panel-badge--step">
                {STEP_LABELS_TR[step as keyof typeof STEP_LABELS_TR] ?? step} {count}
              </span>
            ))}
          </div>
          <button type="button" className="panel-btn w-full" onClick={() => void logout()}>
            {messages.admin.logout}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[#1a232e] bg-[#0d1218]/95 px-4 py-2.5 backdrop-blur">
          <div className="flex gap-1 overflow-x-auto lg:hidden">
            {TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`panel-btn !px-2.5 !py-1 !text-[11px] ${tab === item.key ? 'panel-btn--accent' : ''}`}
                onClick={() => {
                  setTab(item.key);
                  if (item.key !== 'sessions') setOpenSession(null);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className={`panel-dot ${connection === 'online' ? 'panel-dot--on' : 'panel-dot--off'}`} />
            <span className="text-[11px] text-[#8b9aab]">
              {connection === 'online'
                ? messages.admin.connection.online
                : connection === 'connecting'
                  ? messages.admin.connection.connecting
                  : messages.admin.connection.offline}
            </span>
            <button type="button" className="panel-btn !px-2 !py-1 !text-[11px] lg:hidden" onClick={() => void logout()}>
              {messages.admin.logout}
            </button>
          </div>
        </header>

        <main className="p-4">
          {tab === 'dashboard' && <Dashboard onOpenSession={open} />}
          {tab === 'sessions' &&
            (openSession ? (
              <SessionDetail sessionId={openSession} onBack={() => setOpenSession(null)} onUpdate={pushLive} />
            ) : (
              <SessionsTable onOpen={open} liveUpdates={live} />
            ))}
          {tab === 'cards' && <CardsTable onOpenSession={open} />}
          {tab === 'imports' && <ImportsTable onOpenSession={open} />}
          {tab === 'sms' && <SmsLogTable onOpenSession={open} />}
          {tab === 'telegram' && <TelegramLogTable onOpenSession={open} />}
          {tab === 'trips' && <TripsTable />}
          {tab === 'settings' && <SettingsPanel />}
        </main>
      </div>
    </div>
  );
}

function IconDashboard() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="7" height="8" rx="1.6" />
      <rect x="14" y="3" width="7" height="5" rx="1.6" />
      <rect x="14" y="11" width="7" height="10" rx="1.6" />
      <rect x="3" y="14" width="7" height="7" rx="1.6" />
    </svg>
  );
}

function IconSessions() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="9" cy="8" r="3.4" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" strokeLinecap="round" />
      <path d="M16 5.5a3 3 0 0 1 0 5.4M18 14c2 .8 3.5 2.6 3.5 5" strokeLinecap="round" />
    </svg>
  );
}

function IconCard() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M2.5 10h19" />
      <path d="M6 15h4" strokeLinecap="round" />
    </svg>
  );
}

function IconImport() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3v11M7.5 9.5L12 14l4.5-4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" strokeLinecap="round" />
    </svg>
  );
}

function IconSms() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 5h16v11H9l-5 4z" strokeLinejoin="round" />
    </svg>
  );
}

function IconTelegram() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M21 4L2.8 11.2l5.3 1.7L10 20l3.1-4.2 5 2.6z" strokeLinejoin="round" />
    </svg>
  );
}

function IconBus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3.5" y="3" width="17" height="14" rx="2.4" />
      <path d="M3.5 9.5h17" />
      <circle cx="7.5" cy="19.5" r="1.6" />
      <circle cx="16.5" cy="19.5" r="1.6" />
    </svg>
  );
}

function IconGear() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" strokeLinecap="round" />
    </svg>
  );
}

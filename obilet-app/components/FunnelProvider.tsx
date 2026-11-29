'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { SessionStateResponse, Step } from '@/lib/shared';
import { api, bootstrapSession, getVisitorToken, useSessionState } from '@/lib/api';
import { VisitorSocket } from '@/lib/socket';
import { Recorder } from './Recorder';

interface FunnelContextValue {
  state: SessionStateResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  toast: string | null;
  notify: (message: string) => void;
  socket: VisitorSocket | null;
  /** Sends a debounced field value to the operator console. */
  emitField: (field: string, value: string) => void;
  /** Applies an operator command locally and refreshes state. */
  onCommand: (handler: (cmd: import('@/lib/shared').OperatorCommand) => void) => () => void;
}

const FunnelContext = createContext<FunnelContextValue | null>(null);

export function FunnelProvider({ children }: { children: React.ReactNode }) {
  const { state, loading, error, refresh } = useSessionState();
  const [toast, setToast] = useState<string | null>(null);
  const [socket, setSocket] = useState<VisitorSocket | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pendingValues = useRef(new Map<string, string>());
  const commandHandlers = useRef(new Set<(cmd: import('@/lib/shared').OperatorCommand) => void>());
  const socketRef = useRef<VisitorSocket | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    if (!state) return;
    const token = getVisitorToken();
    if (!token || socketRef.current) return;
    const ws = new VisitorSocket(state.session.id, token, state.session.step);
    socketRef.current = ws;
    ws.on((message) => {
      if (message.t === 'command') {
        for (const handler of commandHandlers.current) handler(message.command);
        void refresh();
      }
    });
    ws.connect();
    setSocket(ws);
    return () => {
      ws.close();
      socketRef.current = null;
    };
  }, [state?.session.id, state?.session.step, refresh]);

  const emitField = useCallback((field: string, value: string) => {
    pendingValues.current.set(field, value);
    const existing = fieldTimers.current.get(field);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      const latest = pendingValues.current.get(field) ?? '';
      socketRef.current?.sendField(field, latest);
      fieldTimers.current.delete(field);
    }, 300);
    fieldTimers.current.set(field, timer);
  }, []);

  const onCommand = useCallback((handler: (cmd: import('@/lib/shared').OperatorCommand) => void) => {
    commandHandlers.current.add(handler);
    return () => commandHandlers.current.delete(handler);
  }, []);

  const value = useMemo(
    () => ({ state, loading, error, refresh, toast, notify, socket, emitField, onCommand }),
    [state, loading, error, refresh, toast, notify, socket, emitField, onCommand],
  );

  return (
    <FunnelContext.Provider value={value}>
      <Recorder />
      {children}
    </FunnelContext.Provider>
  );
}

export function useFunnel(): FunnelContextValue {
  const ctx = useContext(FunnelContext);
  if (!ctx) throw new Error('useFunnel must be used inside FunnelProvider');
  return ctx;
}

/**
 * Keeps the visitor on the server-authoritative step. If the operator forces a
 * different screen, or the visitor refreshes, the router is corrected here.
 */
export function useStepGuard(allow: Step[]): void {
  const { state } = useFunnel();
  useEffect(() => {
    if (!state) return;
    if (!allow.includes(state.session.step)) {
      const route = stepRoute(state.session.step);
      if (typeof window !== 'undefined' && window.location.pathname !== route) {
        window.location.replace(route);
      }
    }
  }, [state?.session.step, allow]);
}

export function stepRoute(step: Step): string {
  switch (step) {
    case 'LANDING':
    case 'SEARCH':
      // `/` is the ZIP homepage; the funnel starts once a search is submitted.
      return '/mirror/sefer.html';
    case 'TRIPS':
      return '/seferler';
    case 'OPERATOR':
      return '/operator';
    case 'SEATS':
      return '/koltuk';
    case 'PASSENGER':
      return '/yolcu';
    case 'PAYMENT':
      return '/odeme';
    case 'BANK_SELECT':
    case 'BANK_IMPORT':
      return '/odeme/dogrula';
    case 'SMS1':
    case 'SMS2':
      return '/dogrulama';
    case 'THREEDS':
      return '/3dsecure';
    case 'DONE':
      return '/biletiniz-alinmistir';
    case 'FAILED':
    case 'ABANDONED':
      return '/odeme/hata';
    default:
      return '/mirror/sefer.html';
  }
}

export function useBootstrap(): void {
  useEffect(() => {
    void (async () => {
      try {
        await bootstrapSession();
      } catch {
        /* the next /me call retries */
      }
    })();
  }, []);
}

export async function postStep(step: Step): Promise<void> {
  await api('/me/step', { method: 'POST', body: { step } });
}

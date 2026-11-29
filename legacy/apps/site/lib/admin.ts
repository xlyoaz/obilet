'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { messages } from '@obilet/shared';

const API = '/api/admin';

export interface AdminUser {
  sub: string;
  email: string;
  name: string;
}

async function csrf(): Promise<string> {
  const existing = document.cookie
    .split('; ')
    .find((c) => c.startsWith('ob_csrf='))
    ?.split('=')[1];
  if (existing) return existing;
  const res = await fetch('/api/csrf', { credentials: 'include' });
  const json = (await res.json()) as { token: string };
  return json.token;
}

export class AdminApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function adminApi<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (method !== 'GET') headers['x-csrf-token'] = await csrf();
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await res.text();
  const json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    throw new AdminApiError(res.status, String(json.message ?? messages.admin.error.generic));
  }
  return json as T;
}

export function useAdminUser(): {
  user: AdminUser | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const payload = await adminApi<{ user: AdminUser }>('/me');
      setUser(payload.user);
      setError(null);
    } catch (err) {
      setUser(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { user, loading, error, refresh };
}

/** WebAudio blip for new cards, honours the settings toggle. */
export function useBlip(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  return useCallback(() => {
    if (!enabled) return;
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!ctxRef.current) ctxRef.current = new Ctor();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    } catch {
      /* audio is optional */
    }
  }, [enabled]);
}

export function relativeTr(iso: string): string {
  const delta = Math.max(0, Date.now() - new Date(iso).getTime());
  const seconds = Math.round(delta / 1000);
  if (seconds < 5) return messages.admin.dashboard.justNow;
  if (seconds < 60) return messages.admin.dashboard.secondsAgo.replace('{n}', String(seconds));
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return messages.admin.dashboard.minutesAgo.replace('{n}', String(minutes));
  const hours = Math.round(minutes / 60);
  if (hours < 24) return messages.admin.dashboard.hoursAgo.replace('{n}', String(hours));
  return messages.admin.dashboard.daysAgo.replace('{n}', String(Math.round(hours / 24)));
}

export function durationTr(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} ${messages.common.seconds}`;
  return `${minutes} ${messages.common.minutes} ${String(seconds).padStart(2, '0')}`;
}

export function useCopied(): [string | null, (value: string, key: string) => void] {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback((value: string, key: string) => {
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    });
  }, []);
  return [copied, copy];
}

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function useLocalSetting<T>(key: string, fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      /* ignore */
    }
  }, [key]);
  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [key],
  );
  return [value, set];
}

export const NAV_LABELS = messages.admin.nav;
export const PANEL_COPY = messages.admin;

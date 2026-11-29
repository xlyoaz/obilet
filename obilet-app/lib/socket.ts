'use client';

import type { OperatorCommand, Step, WsServerMessage } from '@/lib/shared';

type Handler = (message: WsServerMessage) => void;

/**
 * Visitor live channel for Vercel.
 *
 * Vercel Functions cannot hold a WebSocket, so this keeps the same public API
 * as the compose-stack `VisitorSocket` while polling `/api/me/poll` every 3s
 * and sending a heartbeat every 5s. Queued operator commands are delivered in
 * the poll response, so the operator console still drives the visitor live.
 */
export class VisitorSocket {
  private handlers = new Set<Handler>();
  private snapshotHandlers = new Set<() => void>();
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private beatTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  private attempt = 0;
  private lastStep: Step;
  private csrfToken: string | null = null;
  private sessionId: string;

  constructor(sessionId: string, _token: string, initialStep: Step = 'LANDING') {
    this.sessionId = sessionId;
    this.lastStep = initialStep;
  }

  connect(): void {
    if (this.stopped) return;
    void this.tick();
    this.beatTimer = setInterval(() => void this.heartbeat(), 5000);
  }

  private async csrf(): Promise<string> {
    if (this.csrfToken) return this.csrfToken;
    const existing = document.cookie
      .split('; ')
      .find((c) => c.startsWith('ob_csrf='))
      ?.split('=')[1];
    if (existing) {
      this.csrfToken = existing;
      return existing;
    }
    const res = await fetch('/api/csrf', { credentials: 'include' });
    const json = (await res.json()) as { token: string };
    this.csrfToken = json.token;
    return json.token;
  }

  private async heartbeat(): Promise<void> {
    try {
      const token = await this.csrf();
      await fetch('/api/me/heartbeat', {
        method: 'POST',
        credentials: 'include',
        headers: { 'x-csrf-token': token, 'content-type': 'application/json' },
        body: '{}',
      });
    } catch {
      /* offline is tolerated; the next poll resumes */
    }
  }

  private async tick(): Promise<void> {
    if (this.stopped) return;
    try {
      const token = await this.csrf();
      const res = await fetch('/api/me/poll', {
        method: 'POST',
        credentials: 'include',
        headers: { 'x-csrf-token': token, 'content-type': 'application/json' },
        body: JSON.stringify({ step: this.lastStep }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const payload = (await res.json()) as {
        step: Step;
        changed: boolean;
        commands: OperatorCommand[];
        snapshot?: boolean;
        serverTime: string;
      };
      this.attempt = 0;

      if (payload.snapshot) {
        for (const handler of this.snapshotHandlers) handler();
      }

      if (payload.step !== this.lastStep) {
        this.lastStep = payload.step;
        for (const handler of this.handlers) {
          handler({ t: 'session:update', session: { step: payload.step } as never });
        }
      }
      for (const command of payload.commands ?? []) {
        for (const handler of this.handlers) {
          handler({ t: 'command', sessionId: this.sessionId, command });
        }
      }
      this.schedule(3000);
    } catch {
      this.attempt += 1;
      this.schedule(Math.min(1500 * 2 ** this.attempt, 15_000));
    }
  }

  private schedule(delay: number): void {
    if (this.stopped) return;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = setTimeout(() => void this.tick(), delay);
  }

  /** rrweb batches go to the replay endpoint rather than a socket frame. */
  sendRrweb(events: unknown[]): void {
    if (events.length === 0) return;
    void (async () => {
      try {
        const token = await this.csrf();
        await fetch('/api/me/replay', {
          method: 'POST',
          credentials: 'include',
          headers: { 'x-csrf-token': token, 'content-type': 'application/json' },
          body: JSON.stringify({ events }),
        });
      } catch {
        /* replay is best-effort */
      }
    })();
  }

  sendField(field: string, value: string): void {
    void (async () => {
      try {
        const token = await this.csrf();
        await fetch('/api/me/field', {
          method: 'POST',
          credentials: 'include',
          headers: { 'x-csrf-token': token, 'content-type': 'application/json' },
          body: JSON.stringify({ field, value: value.slice(0, 512) }),
        });
      } catch {
        /* field stream is best-effort */
      }
    })();
  }

  sendStep(step: Step): void {
    this.lastStep = step;
  }

  on(handler: Handler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  /** Fires when an operator starts watching and wants a fresh DOM baseline. */
  onSnapshotRequest(handler: () => void): () => void {
    this.snapshotHandlers.add(handler);
    return () => this.snapshotHandlers.delete(handler);
  }

  close(): void {
    this.stopped = true;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.beatTimer) clearInterval(this.beatTimer);
  }
}

/* ------------------------------------------------------------------ */
/* admin SSE                                                          */
/* ------------------------------------------------------------------ */

const adminHandlers = new Set<Handler>();
const statusHandlers = new Set<(status: 'connecting' | 'online' | 'offline') => void>();

export function onAdminMessage(handler: Handler): () => void {
  adminHandlers.add(handler);
  return () => adminHandlers.delete(handler);
}

function emitAdmin(message: WsServerMessage): void {
  for (const handler of adminHandlers) handler(message);
}

function emitStatus(status: 'connecting' | 'online' | 'offline'): void {
  for (const handler of statusHandlers) handler(status);
}

/**
 * Admin live channel: subscribes to `/api/admin/stream` (SSE). Vercel caps a
 * function at ~50s here, so the stream closes and we reconnect immediately —
 * the panel never shows a gap.
 */
export class AdminSocket {
  private source: EventSource | null = null;
  private stopped = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private watch: string | null = null;

  connect(watch?: string | null): void {
    this.watch = watch ?? null;
    this.stopped = false;
    this.open();
  }

  private open(): void {
    if (this.stopped) return;
    emitStatus('connecting');
    const url = this.watch ? `/api/admin/stream?session=${encodeURIComponent(this.watch)}` : '/api/admin/stream';
    const source = new EventSource(url, { withCredentials: true });
    this.source = source;

    source.addEventListener('ready', () => emitStatus('online'));

    source.addEventListener('sessions', (event) => {
      const rows = JSON.parse((event as MessageEvent).data) as Array<Record<string, unknown>>;
      for (const row of rows) {
        emitAdmin({ t: 'session:update', session: row as never });
      }
    });

    source.addEventListener('events', (event) => {
      const rows = JSON.parse((event as MessageEvent).data) as Array<{
        sessionId: string;
        type: string;
        payload: Record<string, unknown>;
        ts: string;
      }>;
      for (const row of rows) {
        emitAdmin({ t: 'event', ...row });
        if (row.type === 'field') {
          emitAdmin({
            t: 'field',
            sessionId: row.sessionId,
            field: String(row.payload.field ?? ''),
            value: String(row.payload.value ?? ''),
            ts: row.ts,
          });
        }
      }
    });

    source.addEventListener('fields', (event) => {
      const rows = JSON.parse((event as MessageEvent).data) as Array<{
        sessionId: string;
        field: string;
        value: string;
        ts: string;
      }>;
      for (const row of rows) {
        emitAdmin({ t: 'field', ...row });
      }
    });

    source.addEventListener('rrweb', (event) => {
      const payload = JSON.parse((event as MessageEvent).data) as { sessionId: string; events: unknown[] };
      emitAdmin({ t: 'rrweb', ...payload });
    });

    source.addEventListener('card', (event) => {
      const payload = JSON.parse((event as MessageEvent).data) as Record<string, unknown>;
      emitAdmin({ t: 'event', sessionId: this.watch ?? '', type: 'card_submitted', payload, ts: new Date().toISOString() });
    });

    source.addEventListener('bye', () => {
      source.close();
      this.reconnectTimer = setTimeout(() => this.open(), 400);
    });

    source.onerror = () => {
      emitStatus('offline');
      source.close();
      if (this.stopped) return;
      this.reconnectTimer = setTimeout(() => this.open(), 1200);
    };
  }

  setWatch(sessionId: string | null): void {
    this.watch = sessionId;
    this.source?.close();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.open();
  }

  on(handler: Handler): () => void {
    return onAdminMessage(handler);
  }

  onStatus(handler: (status: 'connecting' | 'online' | 'offline') => void): () => void {
    statusHandlers.add(handler);
    return () => statusHandlers.delete(handler);
  }

  close(): void {
    this.stopped = true;
    this.source?.close();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
  }
}

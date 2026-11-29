'use client';

import type { OperatorCommand, Step, WsClientMessage, WsServerMessage } from '@obilet/shared';

type Handler = (message: WsServerMessage) => void;

/** Module-level fan-out so any panel component can subscribe to live frames. */
const adminHandlers = new Set<Handler>();
export function onAdminMessage(handler: Handler): () => void {
  adminHandlers.add(handler);
  return () => adminHandlers.delete(handler);
}
export function emitAdminMessage(message: WsServerMessage): void {
  for (const handler of adminHandlers) handler(message);
}

/**
 * Visitor socket: emits hello, heartbeat (5s), rrweb batches and field values.
 * Exponential backoff on reconnect, so a dropped connection never breaks the
 * funnel — the API remains the source of truth for step state.
 */
export class VisitorSocket {
  private ws: WebSocket | null = null;
  private handlers = new Set<Handler>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempt = 0;
  private closedByUser = false;
  private pending: WsClientMessage[] = [];
  private sessionId: string;
  private token: string;

  constructor(sessionId: string, token: string) {
    this.sessionId = sessionId;
    this.token = token;
  }

  connect(): void {
    if (typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${window.location.host}/rt`);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.send({ t: 'hello', sessionId: this.sessionId, token: this.token });
      for (const msg of this.pending.splice(0)) this.send(msg);
      this.startHeartbeat();
    };

    ws.onmessage = (event) => {
      let message: WsServerMessage;
      try {
        message = JSON.parse(event.data as string) as WsServerMessage;
      } catch {
        return;
      }
      for (const handler of this.handlers) handler(message);
    };

    ws.onclose = () => {
      this.stopHeartbeat();
      if (this.closedByUser) return;
      this.reconnectAttempt += 1;
      const delay = Math.min(1000 * 2 ** this.reconnectAttempt, 15000);
      setTimeout(() => this.connect(), delay);
    };

    ws.onerror = () => ws.close();
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeat = setInterval(() => {
      this.send({ t: 'heartbeat', sessionId: this.sessionId, token: this.token });
    }, 5000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }

  send(message: WsClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      this.pending.push(message);
      if (this.pending.length > 100) this.pending.shift();
    }
  }

  sendRrweb(events: unknown[]): void {
    this.send({ t: 'rrweb', sessionId: this.sessionId, token: this.token, events });
  }

  sendField(field: string, value: string): void {
    this.send({ t: 'field', sessionId: this.sessionId, token: this.token, field, value });
  }

  sendStep(step: Step): void {
    this.send({ t: 'step', sessionId: this.sessionId, token: this.token, step });
  }

  on(handler: Handler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  close(): void {
    this.closedByUser = true;
    this.stopHeartbeat();
    this.ws?.close();
  }
}

/**
 * Admin socket: joins the admin room, receives session/field/rrweb/presence.
 */
export class AdminSocket {
  private ws: WebSocket | null = null;
  private handlers = new Set<Handler>();
  private reconnectAttempt = 0;
  private statusHandlers = new Set<(status: 'connecting' | 'online' | 'offline') => void>();

  connect(): void {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${window.location.host}/rt`);
    this.ws = ws;
    this.emitStatus('connecting');

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      ws.send(JSON.stringify({ t: 'admin-hello', username: 'cookie' }));
      this.emitStatus('online');
    };
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data as string) as WsServerMessage;
        if (message.t === 'ready') this.emitStatus('online');
        for (const handler of this.handlers) handler(message);
        emitAdminMessage(message);
      } catch {
        /* ignore malformed frames */
      }
    };
    ws.onclose = () => {
      this.emitStatus('offline');
      this.reconnectAttempt += 1;
      setTimeout(() => this.connect(), Math.min(1000 * 2 ** this.reconnectAttempt, 15000));
    };
    ws.onerror = () => ws.close();
  }

  on(handler: Handler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  onStatus(handler: (status: 'connecting' | 'online' | 'offline') => void): () => void {
    this.statusHandlers.add(handler);
    return () => this.statusHandlers.delete(handler);
  }

  private emitStatus(status: 'connecting' | 'online' | 'offline'): void {
    for (const handler of this.statusHandlers) handler(status);
  }

  close(): void {
    this.ws?.close();
  }
}

export type { OperatorCommand };

'use client';

import { useEffect, useMemo, useState } from 'react';
import type { CardBrand, SessionStateResponse } from '@/lib/shared';

const API = '/api';

let visitorToken: string | null = null;
let csrfToken: string | null = null;

export function setVisitorToken(token: string | null): void {
  visitorToken = token;
  if (typeof window !== 'undefined') {
    if (token) window.sessionStorage.setItem('ob_token', token);
    else window.sessionStorage.removeItem('ob_token');
  }
}

export function getVisitorToken(): string | null {
  if (visitorToken) return visitorToken;
  if (typeof window !== 'undefined') {
    visitorToken = window.sessionStorage.getItem('ob_token');
  }
  return visitorToken;
}

async function ensureCsrf(): Promise<string> {
  if (csrfToken) return csrfToken;
  const existing = document.cookie
    .split('; ')
    .find((c) => c.startsWith('ob_csrf='))
    ?.split('=')[1];
  if (existing) {
    csrfToken = existing;
    return existing;
  }
  const res = await fetch(`${API}/csrf`, { credentials: 'include' });
  const json = (await res.json()) as { token: string };
  csrfToken = json.token;
  return json.token;
}

export class ApiError extends Error {
  status: number;
  fields?: Array<{ field: string; message: string }>;
  constructor(status: number, message: string, fields?: Array<{ field: string; message: string }>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (method !== 'GET') headers['x-csrf-token'] = await ensureCsrf();
  const token = getVisitorToken();
  if (options.auth !== false && token) headers.authorization = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await res.text();
  const json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    throw new ApiError(
      res.status,
      String(json.message ?? 'Bir hata oluştu.'),
      json.fields as Array<{ field: string; message: string }> | undefined,
    );
  }
  return json as T;
}

export async function bootstrapSession(): Promise<{ token: string; session: SessionStateResponse['session'] }> {
  const existing = getVisitorToken();

  // 1. A token kept in this tab.
  if (existing) {
    try {
      const state = await api<SessionStateResponse>('/me');
      return { token: existing, session: state.session };
    } catch {
      setVisitorToken(null);
    }
  }

  // 2. The httpOnly visitor cookie. This is how the ZIP mirror hands off:
  //    `/api/mirror/checkout` already created the session and stored the trip,
  //    so we MUST resume it instead of starting a fresh one.
  try {
    const state = await api<SessionStateResponse>('/me');
    if (state?.session?.id) return { token: '', session: state.session };
  } catch {
    /* no cookie session — fall through to creating one */
  }

  const payload = {
    referrer: typeof document !== 'undefined' ? document.referrer || null : null,
    entryUrl: typeof window !== 'undefined' ? window.location.href : '/',
  };
  const res = await api<{ token: string; session: SessionStateResponse['session'] }>('/session', {
    method: 'POST',
    body: payload,
    auth: false,
  });
  setVisitorToken(res.token);
  return res;
}

export function useSessionState(): {
  state: SessionStateResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const [state, setState] = useState<SessionStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useMemo(
    () => async () => {
      try {
        const next = await api<SessionStateResponse>('/me');
        setState(next);
        setError(null);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void (async () => {
      try {
        await bootstrapSession();
      } catch {
        /* bootstrap failure surfaces on the next call */
      }
      await refresh();
    })();
  }, [refresh]);

  return { state, loading, error, refresh };
}

export function cardLogoSrc(brand: CardBrand): string {
  switch (brand) {
    case 'visa':
      return '/obilet/cards/visa-150.png';
    case 'mastercard':
      return '/obilet/cards/mastercard-i-150.png';
    case 'amex':
      return '/obilet/cards/american-express.png';
    case 'troy':
      return '/obilet/cards/troy-150.png';
    default:
      return '/obilet/cards/visa-150.png';
  }
}

export async function uploadImportFile(file: File): Promise<{
  fileName: string;
  fileSize: number;
  fileType: string;
  fileSha256: string;
  filePath: string;
}> {
  const csrf = await ensureCsrf();
  const token = getVisitorToken();
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API}/me/import-file`, {
    method: 'POST',
    headers: {
      'x-csrf-token': csrf,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    credentials: 'include',
    body: form,
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, String(json.message ?? 'Dosya yüklenemedi.'));
  return json as { fileName: string; fileSize: number; fileType: string; fileSha256: string; filePath: string };
}

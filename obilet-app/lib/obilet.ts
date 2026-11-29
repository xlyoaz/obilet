import { Agent, fetch as undiciFetch, type Dispatcher } from 'undici';
import { SocksProxyAgent } from 'socks-proxy-agent';

/**
 * Live obilet integration.
 *
 * Two very different upstreams are involved:
 *
 *  · `v2-api.obilet.com` — the JSON API (session, locations, journeys). Works
 *    over plain HTTPS, authorised with the Basic token.
 *
 *  · `www.obilet.com/json/sefer/{id}` — the seat plan, behind Cloudflare. It
 *    only answers when the TLS fingerprint looks like a real browser. We get
 *    through with a TLS 1.2 handshake using a legacy cipher suite, which is
 *    what Safari/iOS negotiates for this host. The supplied SOCKS5 proxies are
 *    tried as a fallback when the direct handshake is blocked.
 */

const API_BASE = (process.env.OBILET_API_URL || 'https://v2-api.obilet.com/api').replace(/\/$/, '');
const WEB_BASE = 'https://www.obilet.com';
const TIMEOUT = Number(process.env.OBILET_TIMEOUT_MS || 15000);

/** TLS profile that passes Cloudflare for www.obilet.com. */
const legacyAgent = new Agent({
  connect: {
    minVersion: 'TLSv1.2',
    maxVersion: 'TLSv1.2',
    ciphers: 'ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384',
    ecdhCurve: 'X25519:P-256',
  },
});

const BROWSER_HEADERS: Record<string, string> = {
  'x-requested-with': 'XMLHttpRequest',
  'content-type': 'application/json',
  accept: 'application/json',
  'accept-language': 'tr-TR,tr;q=0.9,en;q=0.8',
  origin: WEB_BASE,
  referer: `${WEB_BASE}/`,
  'user-agent':
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
};

export interface ProxyConfig {
  host: string;
  port: string;
  user: string;
  pass: string;
}

export function parseProxies(raw: string | undefined): ProxyConfig[] {
  if (!raw) return [];
  return raw
    .split(/[\s,]+/)
    .map((token) => token.trim())
    .filter(Boolean)
    .map((token) => {
      const [host, port, user, pass] = token.split(':');
      return host && port && user && pass ? { host, port, user, pass } : null;
    })
    .filter((p): p is ProxyConfig => p !== null);
}

function proxies(): ProxyConfig[] {
  return parseProxies(process.env.LIVAPROXY_PROXIES);
}

function proxyUrl(p: ProxyConfig): string {
  return `socks5://${encodeURIComponent(p.user)}:${encodeURIComponent(p.pass)}@${p.host}:${p.port}`;
}

/* ------------------------------------------------------------------ */
/* API client                                                          */
/* ------------------------------------------------------------------ */

interface DeviceSession {
  'session-id': string;
  'device-id': string;
}

let cached: { ds: DeviceSession; at: number } | null = null;

function apiHeaders(): Record<string, string> {
  const token = process.env.OBILET_API_TOKEN;
  if (!token) throw new Error('OBILET_API_TOKEN missing');
  return {
    authorization: `Basic ${token}`,
    'content-type': 'application/json',
    accept: 'application/json',
  };
}

async function apiPost<T>(path: string, body: unknown): Promise<T | null> {
  const controllers = new AbortController();
  const budget = BRIDGE ? Math.max(TIMEOUT, 45000) : TIMEOUT;
  const timer = setTimeout(() => controllers.abort(), budget);
  try {
    const res = await fetch(`${bridged.apiBase}${path}`, {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify(body),
      signal: controllers.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { status?: string; data?: T };
    return json.status === 'Success' ? (json.data as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function deviceSession(force = false): Promise<DeviceSession | null> {
  if (!force && cached && Date.now() - cached.at < 6 * 3600 * 1000) return cached.ds;
  const data = await apiPost<DeviceSession>('/client/getsession', {
    type: 1,
    connection: { 'ip-address': '165.114.41.21', port: '5117' },
    browser: { name: 'Chrome', version: '120.0.0.0' },
  });
  if (!data?.['session-id']) return null;
  cached = { ds: data, at: Date.now() };
  return data;
}

async function callApi<T>(method: string, data: unknown, date: string): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const ds = await deviceSession(attempt > 0);
    if (!ds) continue;
    const result = await apiPost<T>(`/${method}`, {
      'device-session': ds,
      date: `${date}T00:00:00`,
      language: 'tr-TR',
      data,
    });
    if (result !== null) return result;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* raw obilet journey shape                                           */
/* ------------------------------------------------------------------ */

interface RawFeature {
  name?: string;
  'is-promoted'?: boolean;
  'back-color'?: string;
  'fore-color'?: string;
}

export interface RawJourney {
  id: number;
  'partner-id': number;
  'partner-name': string;
  'bus-type': string;
  'bus-type-name'?: string;
  'total-seats': number;
  'available-seats': number;
  'is-active'?: boolean;
  'partner-rating'?: number;
  features?: RawFeature[];
  journey: {
    departure: string;
    arrival: string;
    duration: string;
    'internet-price': number;
    'original-price'?: number;
    origin: string;
    destination: string;
    currency: string;
    features?: string[];
    available?: boolean;
  };
}

export async function fetchJourneys(
  originId: number,
  destinationId: number,
  date: string,
): Promise<RawJourney[] | null> {
  const data = await callApi<RawJourney[]>(
    'journey/getbusjourneys',
    { 'origin-id': originId, 'destination-id': destinationId, 'departure-date': date },
    date,
  );
  return Array.isArray(data) ? data : null;
}

/* ------------------------------------------------------------------ */
/* live seat plan (Cloudflare-guarded)                                 */
/* ------------------------------------------------------------------ */

export interface RawSeat {
  no: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'empty' | 'full';
  gender: 'male' | 'female' | null;
  single: boolean;
}

const SEAT_RE = /<a\b([^>]*\bobilet:seat="\d+"[^>]*)>(.*?)<\/a>/gs;

function attr(source: string, name: string): string | null {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(source);
  return match ? match[1] : null;
}

/** Parses obilet's seat SVG into positioned seat records. */
export function parseBusSvg(svg: string): { seats: Record<number, RawSeat>; total: number } {
  const seats: Record<number, RawSeat> = {};
  for (const match of svg.matchAll(SEAT_RE)) {
    const attrs = match[1];
    const inner = match[2];
    const no = Number(attr(attrs, 'obilet:seat'));
    if (!Number.isFinite(no)) continue;
    const classes = (attr(attrs, 'class') ?? '').split(/\s+/);
    const use = /<use\b[^>]*>/s.exec(inner)?.[0] ?? '';
    const available =
      classes.includes('available') || (attr(attrs, 'obilet:available') ?? '').toLowerCase() === 'yes';
    seats[no] = {
      no,
      label: attr(attrs, 'obilet:seatlabel') || String(no),
      x: Number(attr(use, 'x') ?? 0),
      y: Number(attr(use, 'y') ?? 0),
      w: Number(attr(use, 'width') ?? 53),
      h: Number(attr(use, 'height') ?? 49),
      status: available ? 'empty' : 'full',
      gender: available ? null : classes.includes('male') ? 'male' : classes.includes('female') ? 'female' : null,
      single: classes.includes('single-seat'),
    };
  }
  return { seats, total: Object.keys(seats).length };
}

/** Direct attempt: undici's own fetch so our TLS profile survives. */
async function postWebDirect(path: string): Promise<{ bus?: string } | null> {
  const res = await undiciFetch(`${WEB_BASE}${path}`, {
    method: 'POST',
    headers: BROWSER_HEADERS,
    body: '{}',
    signal: AbortSignal.timeout(TIMEOUT),
    dispatcher: legacyAgent,
  });
  if (res.status !== 200) return null;
  const text = await res.text();
  return text.trimStart().startsWith('{') ? (JSON.parse(text) as { bus?: string }) : null;
}

/** Proxy attempt: agent-base style agent, which only the global fetch accepts. */
async function postWebViaProxy(path: string, proxy: ProxyConfig): Promise<{ bus?: string } | null> {
  const res = await fetch(`${WEB_BASE}${path}`, {
    method: 'POST',
    headers: BROWSER_HEADERS,
    body: '{}',
    signal: AbortSignal.timeout(TIMEOUT),
    // @ts-expect-error Next's fetch types omit `agent`, but Node honours it.
    agent: new SocksProxyAgent(proxyUrl(proxy)),
  });
  if (res.status !== 200) return null;
  const text = await res.text();
  return text.trimStart().startsWith('{') ? (JSON.parse(text) as { bus?: string }) : null;
}

async function postWeb(path: string): Promise<{ bus?: string } | null> {
  if (BRIDGE) {
    try {
      const res = await fetch(`${BRIDGE}${path}`, {
        method: 'POST',
        headers: BROWSER_HEADERS,
        body: '{}',
        signal: AbortSignal.timeout(Math.max(TIMEOUT, 45000)),
      });
      if (res.status === 200) {
        const text = await res.text();
        if (text.trimStart().startsWith('{')) return JSON.parse(text) as { bus?: string };
      }
    } catch {
      /* fall through to the direct/proxy chain */
    }
    return null;
  }

  try {
    const direct = await postWebDirect(path);
    if (direct?.bus) return direct;
  } catch {
    /* Cloudflare may reset the direct handshake; fall back to proxies */
  }

  for (const proxy of proxies()) {
    try {
      const viaProxy = await postWebViaProxy(path, proxy);
      if (viaProxy?.bus) return viaProxy;
    } catch {
      /* try the next proxy */
    }
  }
  return null;
}

export async function fetchSeatPlan(
  journeyId: number,
): Promise<{ seats: Record<number, RawSeat>; total: number; source: 'live' } | null> {
  const payload = await postWeb(`/json/sefer/${Math.trunc(journeyId)}`);
  if (!payload?.bus) return null;
  const parsed = parseBusSvg(payload.bus);
  if (parsed.total === 0) return null;
  return { ...parsed, source: 'live' };
}

/* ------------------------------------------------------------------ */
/* locations                                                           */
/* ------------------------------------------------------------------ */

export interface RawLocation {
  id: number;
  name: string;
  type: string;
  'parent-id': number | null;
  'reference-country': string | null;
  keywords?: string | null;
}

let locationsCache: { rows: RawLocation[]; at: number } | null = null;

/** Full obilet location tree, cached for a day. ~77MB payload, once per day. */
export async function fetchLocations(): Promise<RawLocation[] | null> {
  if (locationsCache && Date.now() - locationsCache.at < 24 * 3600 * 1000) return locationsCache.rows;
  const data = await callApi<RawLocation[]>('location/getlocations', {}, new Date().toISOString().slice(0, 10));
  if (!Array.isArray(data)) return null;
  locationsCache = { rows: data, at: Date.now() };
  return data;
}

export function proxyCount(): number {
  return proxies().length;
}

export const upstream = {
  apiBase: API_BASE,
  webBase: WEB_BASE,
  configured: Boolean(process.env.OBILET_API_TOKEN),
};

/* ------------------------------------------------------------------ */
/* curl_cffi bridge (scripts/obilet-proxy.py)                          */
/* ------------------------------------------------------------------ */

/**
 * Node cannot clear Cloudflare on either upstream: undici is fingerprinted and
 * answered with `403 Just a moment...`, direct *and* through SOCKS. The bridge
 * replays a browser handshake, so when it is set we use it for everything and
 * skip both the TLS pinning and the proxy pool.
 */
const BRIDGE = (process.env.OBILET_BRIDGE_URL || '').replace(/\/$/, '');

export function bridgeEnabled(): boolean {
  return Boolean(BRIDGE);
}

export const bridged = {
  apiBase: BRIDGE ? `${BRIDGE}/api` : API_BASE,
  webBase: BRIDGE || WEB_BASE,
};

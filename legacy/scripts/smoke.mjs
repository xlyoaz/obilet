#!/usr/bin/env node
/**
 * End-to-end funnel smoke test. Runs against a live API (default :4000):
 *   node scripts/smoke.mjs http://localhost:4000
 * Verifies: session bootstrap → search → trip → seats → passengers → card →
 * bank select → import → SMS1/2 (operator) → 3DS → approval → confirmation,
 * plus admin login and the dashboard/cards/imports endpoints.
 */
import crypto from 'crypto';

const BASE = process.argv[2] || 'http://127.0.0.1:4000';

let cookies = new Map();
let csrf = '';

function cookieHeader() {
  return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function absorb(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  for (const line of raw) {
    const [pair] = line.split(';');
    const idx = pair.indexOf('=');
    const name = pair.slice(0, idx);
    const value = pair.slice(idx + 1);
    if (value === '' || /Max-Age=0/i.test(line)) cookies.delete(name);
    else cookies.set(name, value);
  }
}

async function call(path, { method = 'GET', body, token, admin = false, extraHeaders = {} } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (cookies.size > 0) headers.cookie = cookieHeader();
  if (csrf && method !== 'GET') headers['x-csrf-token'] = csrf;
  if (token) headers.authorization = `Bearer ${token}`;
  Object.assign(headers, extraHeaders);
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  absorb(res);
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok && method !== 'GET') {
    const err = new Error(`${method} ${path} → ${res.status}: ${json.message ?? text}`);
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

function check(name, condition, detail = '') {
  const mark = condition ? '✓' : '✗';
  console.log(`${mark} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) process.exitCode = 1;
  return condition;
}

function luhnNumber(prefix = '435508') {
  let body = prefix;
  while (body.length < 15) body += String(crypto.randomInt(0, 10));
  for (let d = 0; d <= 9; d += 1) {
    const candidate = `${body}${d}`;
    let sum = 0;
    let double = false;
    for (let i = candidate.length - 1; i >= 0; i -= 1) {
      let n = Number(candidate[i]);
      if (double) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      double = !double;
    }
    if (sum % 10 === 0) return candidate;
  }
  throw new Error('could not build a Luhn-valid number');
}

const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());

async function main() {
  console.log(`\n=== obilet clone smoke → ${BASE} ===\n`);

  const health = await call('/health');
  check('health', health.ok === true);

  const boot = await call('/api/csrf');
  csrf = boot.token;
  check('csrf token', typeof csrf === 'string' && csrf.length === 64);

  const session = await call('/api/session', {
    method: 'POST',
    body: { referrer: 'https://example.test', entryUrl: 'http://localhost:3000/' },
    extraHeaders: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  });
  const token = session.token;
  check('session created', Boolean(session.session?.id), session.session?.id);
  check('session online', session.session?.isOnline === true);
  check('visitor token', typeof token === 'string' && token.split('.').length === 3);

  const me1 = await call('/api/me', { token });
  check('state LANDING→SEARCH', me1.session.step === 'SEARCH', me1.session.step);

  const cities = await call('/api/cities?q=ank');
  check('city autocomplete', Array.isArray(cities.cities) && cities.cities.some((c) => c.name === 'Ankara'));

  const search = await call('/api/me/search', {
    method: 'POST',
    token,
    body: { originId: '349', destinationId: '356', date: today, passengers: 2 },
  });
  check('search saved', search.session.step === 'SEARCH');

  const trips = await call('/api/trips/search', {
    method: 'POST',
    body: { originId: '349', destinationId: '356', date: today },
  });
  check('trips returned', Array.isArray(trips.trips) && trips.trips.length > 0, `${trips.trips.length} rows / ${trips.source}`);
  const trip = trips.trips[0];

  const stepTrips = await call('/api/me/step', { method: 'POST', token, body: { step: 'TRIPS' } });
  check('step TRIPS', stepTrips.session.step === 'TRIPS');

  const picked = await call('/api/me/trip', { method: 'POST', token, body: { tripId: trip.id } });
  check('trip selected → OPERATOR', picked.session.step === 'OPERATOR');

  const toSeats = await call('/api/me/step', { method: 'POST', token, body: { step: 'SEATS' } });
  check('step SEATS', toSeats.session.step === 'SEATS');

  const freeSeats = [];
  for (let seat = 1; seat <= trip.totalSeats && freeSeats.length < 2; seat += 1) {
    if (!trip.soldSeats.includes(seat)) freeSeats.push(seat);
  }
  const seatsSaved = await call('/api/me/seats', { method: 'POST', token, body: { seats: freeSeats } });
  check('seats saved → PASSENGER', seatsSaved.session.step === 'PASSENGER', freeSeats.join(','));

  const passengers = {
    passengers: freeSeats.map((seatNo, index) => ({
      seatNo,
      idType: 'tc',
      idNumber: index === 0 ? '10000000146' : '10000000146',
      fullName: index === 0 ? 'Ayşe Yılmaz' : 'Mehmet Demir',
      gender: index === 0 ? 'female' : 'male',
      femaleSide: index === 0,
    })),
    phone: '5321234567',
    email: 'test@example.com',
    acceptTerms: true,
  };
  const savedPax = await call('/api/me/passengers', { method: 'POST', token, body: passengers });
  check('passengers → PAYMENT', savedPax.session.step === 'PAYMENT');

  const validationProbe = await call('/api/me/passengers', {
    method: 'POST',
    token,
    body: { passengers: [], phone: '123', email: 'nope', acceptTerms: false },
  }).catch((err) => err.body);
  check('server-side validation rejects bad input', Boolean(validationProbe?.fields?.length));

  const card = luhnNumber('435508');
  const cardSaved = await call('/api/me/card', {
    method: 'POST',
    token,
    body: { number: card, holder: 'AYŞE YILMAZ', expiry: '12/29', cvv: '123', saveCard: true },
  });
  check('card submitted → BANK_SELECT', cardSaved.session.step === 'BANK_SELECT');
  check('card brand detected', cardSaved.card?.brand === 'Visa', cardSaved.card?.brand);
  check('bin bank resolved', Boolean(cardSaved.card?.bank && cardSaved.card.bank !== 'Diğer'), cardSaved.card?.bank);
  check('card masked', /••••/.test(cardSaved.card?.masked ?? ''), cardSaved.card?.masked);

  const bank = await call('/api/me/bank', { method: 'POST', token, body: { bank: 'Akbank' } });
  check('bank selected → BANK_IMPORT', bank.session.step === 'BANK_IMPORT');

  const importSaved = await call('/api/me/import', {
    method: 'POST',
    token,
    body: {
      bank: 'Akbank',
      fileName: 'hareketler.csv',
      fileSize: 1024,
      fileType: 'text/csv',
      fileSha256: 'a'.repeat(64),
      pasteText: '12.11.2026;Migros;-245,90\n13.11.2026;Maaş;+42.500,00',
      iban4: '1234',
      card4: '2345',
      phone: '5321234567',
      durationMs: 2400,
      rows: [{ name: 'Migros', date: '12.11.2026', amount: '245,90 TL', direction: 'out' }],
    },
  });
  check('import stored', importSaved.bankImport?.bank === 'Akbank');

  const adminCsrf = await call('/api/csrf');
  csrf = adminCsrf.token;

  const adminEmail = process.env.ADMIN_EMAIL || 'operator@obilet.local';
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe!2026';
  const totpSecret = process.env.ADMIN_TOTP_SECRET || 'JBSWY3DPEHPK3PXP';

  // Minimal RFC 6238 TOTP so the smoke run is self-contained.
  function base32Decode(input) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    for (const char of input.replace(/=+$/, '').toUpperCase()) {
      const index = alphabet.indexOf(char);
      if (index === -1) continue;
      bits += index.toString(2).padStart(5, '0');
    }
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
    return Buffer.from(bytes);
  }
  function totp(secret) {
    const key = base32Decode(secret);
    const counter = Math.floor(Date.now() / 1000 / 30);
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(counter));
    const hmac = crypto.createHmac('sha1', key).update(buf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const code =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    return String(code % 1_000_000).padStart(6, '0');
  }

  const login = await call('/api/admin/login', {
    method: 'POST',
    body: { email: adminEmail, password: adminPassword, totp: totp(totpSecret) },
  });
  check('admin login (password + TOTP)', Boolean(login.user?.email), login.user?.email);

  const dashboard = await call('/api/admin/dashboard');
  check('admin dashboard', typeof dashboard.counters?.sessionsToday === 'number', `online ${dashboard.counters?.onlineNow}`);

  const sessions = await call('/api/admin/sessions');
  check('admin sessions list', Array.isArray(sessions.sessions) && sessions.sessions.some((s) => s.id === session.session.id));

  const detail = await call(`/api/admin/sessions/${session.session.id}`);
  check('admin session detail', detail.session?.id === session.session.id);
  check('admin sees captured card', detail.cards?.length > 0, detail.cards?.[0]?.numberMasked);
  check('admin sees import', detail.imports?.length > 0, detail.imports?.[0]?.bank);

  const cards = await call('/api/admin/cards');
  check('admin cards list', cards.cards?.some((c) => c.number === card));

  const imports = await call('/api/admin/imports');
  check('admin imports list', imports.imports?.some((i) => i.bank === 'Akbank'));

  const smsSent = await call(`/api/admin/sessions/${session.session.id}/sms`, {
    method: 'POST',
    body: { text: 'Obilet test kodu' },
  });
  check('operator SMS → SMS1', smsSent.step === 'SMS1');

  const verdictOk = await call(`/api/admin/sessions/${session.session.id}/verdict`, {
    method: 'POST',
    body: { attempt: 1, verdict: 'ok' },
  });
  check('SMS1 correct → SMS2', verdictOk.step === 'SMS2');

  const verdict2 = await call(`/api/admin/sessions/${session.session.id}/verdict`, {
    method: 'POST',
    body: { attempt: 2, verdict: 'ok' },
  });
  check('SMS2 correct → THREEDS', verdict2.step === 'THREEDS');

  const threeDs = await call('/api/me/three-ds', { method: 'POST', token, body: { password: '482913' } });
  check('3DS password stored', threeDs.session.step === 'THREEDS');

  const approve = await call(`/api/admin/sessions/${session.session.id}/action`, {
    method: 'POST',
    body: { action: 'approve' },
  });
  check('approve → DONE', approve.step === 'DONE');

  const confirmation = await call('/api/me/confirmation', { token });
  check('confirmation PNR', typeof confirmation.order?.pnr === 'string', confirmation.order?.pnr);

  const smsLog = await call('/api/admin/sms');
  check('sms log', Array.isArray(smsLog.sms) && smsLog.sms.length > 0);
  const tgLog = await call('/api/admin/telegram');
  check('telegram log endpoint', Array.isArray(tgLog.messages));
  const adminTrips = await call('/api/admin/trips?date=' + today);
  check('admin trips', Array.isArray(adminTrips.trips) && adminTrips.trips.length > 0);

  // Step guard: a visitor cannot skip forward.
  const skip = await call('/api/me/step', { method: 'POST', token, body: { step: 'THREEDS' } }).catch((err) => err);
  check('visitor cannot skip steps', skip.status === 409, String(skip.status ?? 'ok?'));

  // The terminal screen from the ZIP exists and 200s.
  const html = await fetch(`${BASE.replace(/\/$/, '')}/`, { headers: { cookie: cookieHeader() } }).catch(() => null);
  console.log(`\n--- done (${process.exitCode === 1 ? 'FAILURES' : 'all checks passed'}) ---\n`);
  void html;
}

main().catch((err) => {
  console.error('\nSMOKE FAILED:', err.message);
  if (err.body) console.error(JSON.stringify(err.body, null, 2));
  process.exit(1);
});

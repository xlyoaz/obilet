#!/usr/bin/env node
/**
 * End-to-end production smoke test for the deployed Vercel app.
 *   node obilet-app/scripts/smoke.mjs https://obilet-clone.vercel.app
 * Exercises the full funnel plus the admin endpoints, and asserts the
 * server-side step guard still rejects skipping.
 */
import crypto from 'crypto';

const BASE = (process.argv[2] || 'https://obilet-clone.vercel.app').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'operator@obilet.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ChangeMe!2026';
const TOTP_SECRET = process.env.ADMIN_TOTP_SECRET || 'JBSWY3DPEHPK3PXP';

const jar = new Map();
let csrf = '';

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function absorb(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  for (const line of raw) {
    const [pair] = line.split(';');
    const idx = pair.indexOf('=');
    if (idx < 0) continue;
    const name = pair.slice(0, idx).trim();
    const value = pair.slice(idx + 1);
    if (!value || /max-age=0/i.test(line)) jar.delete(name);
    else jar.set(name, value);
  }
}

async function call(path, { method = 'GET', body, headers: extra = {} } = {}) {
  const headers = { 'content-type': 'application/json', ...extra };
  const cookie = cookieHeader();
  if (cookie) headers.cookie = cookie;
  if (csrf && method !== 'GET') headers['x-csrf-token'] = csrf;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  absorb(res);
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  return { status: res.status, ok: res.ok, json };
}

let failures = 0;
function check(name, condition, detail = '') {
  console.log(`${condition ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) failures += 1;
}

function luhn(prefix = '435508') {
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
  throw new Error('luhn');
}

function base32(input) {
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
  const key = base32(secret);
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

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());

async function main() {
  console.log(`\n=== obilet-clone production smoke → ${BASE} ===\n`);

  const health = await call('/api/health');
  check('health + Neon reachable', health.json.ok === true, `${health.json.counts?.trips ?? 0} trips`);

  const csrfRes = await call('/api/csrf');
  csrf = csrfRes.json.token;
  check('csrf token matches cookie', Boolean(csrf) && jar.get('ob_csrf') === csrf);

  const session = await call('/api/session', {
    method: 'POST',
    body: { referrer: 'https://example.test', entryUrl: `${BASE}/` },
    headers: {
      'user-agent':
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    },
  });
  check('session created', Boolean(session.json.session?.id), session.json.session?.id);
  check('starts in LANDING', session.json.session?.step === 'LANDING', session.json.session?.step);
  check('visitor cookie set', Boolean(jar.get('ob_vid')));
  check('UA parsed as mobile', session.json.session?.device === 'Mobil', session.json.session?.device);

  const cities = await call('/api/cities?q=ank');
  check('city autocomplete', cities.json.cities?.some((c) => c.name === 'Ankara'));

  const search = await call('/api/me/search', {
    method: 'POST',
    body: { originId: '349', destinationId: '356', date: today, passengers: 2 },
  });
  check('search saved → SEARCH', search.json.ok === true);
  const afterSearch = await call('/api/me');
  check('state advanced to SEARCH', afterSearch.json.session?.step === 'SEARCH', afterSearch.json.session?.step);

  const trips = await call('/api/trips/search', {
    method: 'POST',
    body: { originId: '349', destinationId: '356', date: today },
  });
  const trip = trips.json.trips?.[0];
  check('trips returned', Boolean(trip), `${trips.json.trips?.length ?? 0} rows (${trips.json.source})`);

  const stepTrips = await call('/api/me/step', { method: 'POST', body: { step: 'TRIPS' } });
  check('step → TRIPS', stepTrips.json.ok === true);

  const picked = await call('/api/me/trip', { method: 'POST', body: { tripId: trip.id } });
  check('trip → OPERATOR', picked.json.ok === true);

  await call('/api/me/step', { method: 'POST', body: { step: 'SEATS' } });

  const free = [];
  for (let seat = 1; seat <= trip.totalSeats && free.length < 2; seat += 1) {
    if (!trip.soldSeats.includes(seat)) free.push(seat);
  }
  const seats = await call('/api/me/seats', { method: 'POST', body: { seats: free } });
  check('seats → PASSENGER', seats.json.ok === true, free.join(','));

  const pax = await call('/api/me/passengers', {
    method: 'POST',
    body: {
      passengers: free.map((seatNo, index) => ({
        seatNo,
        idType: 'tc',
        idNumber: '10000000146',
        fullName: index === 0 ? 'Ayşe Yılmaz' : 'Mehmet Demir',
        gender: index === 0 ? 'female' : 'male',
        femaleSide: index === 0,
      })),
      phone: '5321234567',
      email: 'test@example.com',
      acceptTerms: true,
    },
  });
  check('passengers → PAYMENT', pax.json.ok === true);

  const invalid = await call('/api/me/passengers', {
    method: 'POST',
    body: { passengers: [], phone: '123', email: 'nope', acceptTerms: false },
  });
  check('server validation rejects bad input', invalid.status === 400 && invalid.json.fields?.length > 0);

  const pan = luhn();
  const card = await call('/api/me/card', {
    method: 'POST',
    body: { number: pan, holder: 'AYŞE YILMAZ', expiry: '12/29', cvv: '123', saveCard: true },
  });
  check('card → BANK_SELECT', card.json.ok === true);
  const state = await call('/api/me');
  check('brand detected (Visa)', state.json.card?.brand === 'Visa', state.json.card?.brand);
  check('BIN bank resolved', state.json.card?.bank !== 'Diğer', state.json.card?.bank);
  check('card masked in read model', /\*\*/.test(state.json.card?.masked ?? ''), state.json.card?.masked);

  const bank = await call('/api/me/bank', { method: 'POST', body: { bank: 'Akbank' } });
  check('bank → BANK_IMPORT', bank.json.ok === true);

  const imp = await call('/api/me/import', {
    method: 'POST',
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
  check('bank import stored', Boolean(imp.json.importId));

  const skipped = await call('/api/me/step', { method: 'POST', body: { step: 'THREEDS' } });
  check('visitor cannot skip steps', skipped.status === 409, String(skipped.status));

  // ---- admin ----
  csrf = (await call('/api/csrf')).json.token;
  const login = await call('/api/admin/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, totp: totp(TOTP_SECRET) },
  });
  check('admin login (password + TOTP)', login.json.user?.email === ADMIN_EMAIL, login.json.user?.email ?? login.json.message);

  const dashboard = await call('/api/admin/dashboard');
  check('dashboard counters', typeof dashboard.json.counters?.sessionsToday === 'number', `online ${dashboard.json.counters?.onlineNow}`);

  const list = await call('/api/admin/sessions');
  check('session appears in admin list', list.json.sessions?.some((row) => row.id === session.json.session.id));

  const detail = await call(`/api/admin/sessions/${session.json.session.id}`);
  check('session detail', detail.json.session?.id === session.json.session.id);
  check('admin sees card (masked + cvv)', Boolean(detail.json.cards?.[0]?.numberMasked), detail.json.cards?.[0]?.numberMasked);
  check('admin sees import rows', detail.json.imports?.[0]?.bank === 'Akbank');

  const cards = await call('/api/admin/cards');
  check('cards table exposes PAN', cards.json.cards?.some((row) => row.number === pan));

  const imports = await call('/api/admin/imports');
  check('imports table lists the record', imports.json.imports?.some((row) => row.bank === 'Akbank'));

  const sid = session.json.session.id;
  const sms = await call(`/api/admin/sessions/${sid}/action`, { method: 'POST', body: { action: 'send-sms' } });
  check('operator SMS → SMS1', sms.json.step === 'SMS1', sms.json.step);

  const ok1 = await call(`/api/admin/sessions/${sid}/action`, { method: 'POST', body: { action: 'sms1-ok' } });
  check('SMS1 ✅ → SMS2', ok1.json.step === 'SMS2');

  const ok2 = await call(`/api/admin/sessions/${sid}/action`, { method: 'POST', body: { action: 'sms2-ok' } });
  check('SMS2 ✅ → THREEDS', ok2.json.step === 'THREEDS');

  const tds = await call('/api/me/three-ds', { method: 'POST', body: { password: '482913' } });
  check('3DS password accepted', tds.json.ok === true);

  const approve = await call(`/api/admin/sessions/${sid}/action`, { method: 'POST', body: { action: 'approve' } });
  check('approve → DONE', approve.json.step === 'DONE', approve.json.step);

  const confirmation = await call('/api/me/confirmation');
  check('confirmation PNR issued', typeof confirmation.json.order?.pnr === 'string', confirmation.json.order?.pnr);

  const smsLog = await call('/api/admin/sms');
  check('sms log populated', smsLog.json.sms?.length > 0);

  const tgLog = await call('/api/admin/telegram');
  check('telegram log endpoint', Array.isArray(tgLog.json.messages), `${tgLog.json.messages?.length ?? 0} rows (enabled=${tgLog.json.status?.enabled})`);

  const adminTrips = await call(`/api/admin/trips?date=${today}`);
  check('admin trips list', adminTrips.json.trips?.length > 0, `${adminTrips.json.trips?.length ?? 0} trips`);

  const out = await call('/api/admin/logout', { method: 'POST', body: {} });
  check('admin logout', out.json.ok === true);

  const pnrClose = await call('/api/admin/dashboard');
  check('admin protected after logout', pnrClose.status === 401);

  // page renders
  const home = await fetch(`${BASE}/`, { headers: { 'user-agent': 'Mozilla/5.0' } });
  const html = await home.text();
  check('landing renders', home.status === 200 && html.includes('obilet'));
  const verify = await fetch(`${BASE}/odeme/dogrula`);
  const vhtml = await verify.text();
  check('verification page renders', verify.status === 200);
  check('no A101 traces in verification DOM', !/a101/i.test(vhtml));
  check('verification title correct', /Güvenli Ödeme Doğrulama \| Obilet/.test(vhtml));

  // The 3-D Secure card is its own surface (a bank-app style validation sheet);
  // assert it renders with obilet branding and no leftover shop branding.
  // The mobile home posts to /seferler/<o>-<d>/<date>, which the middleware
  // rewrites to the mobile list. Guard the whole handoff: handler present,
  // target served, and the desktop list able to forward a phone that lands on it.
  const mobileHome = await fetch(`${BASE}/`, { headers: { 'user-agent': MOBILE_UA } });
  const mhtml = await mobileHome.text();
  check('mobile home ships the search handler', /mirror-location\.js/.test(mhtml));
  const locJs = await fetch(`${BASE}/mirror/mirror-location.js`);
  check('search handler targets /seferler/', /\/seferler\//.test(await locJs.text()));
  const deep = await fetch(`${BASE}/seferler/349-356/2026-12-01`, { headers: { 'user-agent': MOBILE_UA } });
  check('mobile journey URL is served', deep.status === 200);
  const desktopList = await fetch(`${BASE}/mirror/sefer.html?o=349&d=356&date=2026-12-01`);
  const dhtml = await desktopList.text();
  check('desktop list loads the redirect guard', /mirror-location\.js/.test(dhtml));

  const tdsPage = await fetch(`${BASE}/3dsecure`);
  const thtml = await tdsPage.text();
  check('3ds page renders', tdsPage.status === 200);
  check('3ds is obilet branded', /Kart Doğrulama/.test(thtml) && /aria-label="obilet"/.test(thtml));
  check('3ds has no A101 branding', !/a-?101/i.test(thtml));
  check('3ds asks for the OTP', /Doğrulama kodunu giriniz/.test(thtml));

  console.log(`\n--- ${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} FAILURE(S)`} ---\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\nSMOKE ERROR:', err.message);
  process.exit(1);
});

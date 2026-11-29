# Obilet Clone — deployment notes

Production: **https://obilet-clone.vercel.app**
Vercel scope: `yusufguneraydin-9930` · Neon project: `nameless-wave-03393662` (`obilet` db)

## Architecture on Vercel

The `docker compose` stack in `../legacy/` assumes long-lived processes (WebSockets, Redis,
a Telegram polling loop). Vercel Functions have none of those, so `obilet-app/` is a
single self-contained Next.js 14 project that keeps the same funnel, admin panel and
Telegram bot but swaps the infrastructure:

| Compose stack | This deployment |
| --- | --- |
| Express API (`legacy/apps/api`) | Next.js Route Handlers under `app/api/**` |
| `wss://…/rt` (visitor) | 3s long-poll on `POST /api/me/poll` (+5s heartbeat) |
| `wss://…/rt` (admin) | Server-Sent Events on `GET /api/admin/stream` |
| Redis pub/sub | Postgres append-only tables (`Event`, `OperatorCommand`, `ReplayChunk`) |
| Redis rrweb buffer | `ReplayChunk` rows (60-chunk ring per session) |
| Redis OTP store | `Session.otpCode` + `otpExpiresAt` |
| Telegram long-polling | Telegram **webhook** (`POST /api/telegram/webhook`) |
| Nginx | Vercel edge + `next.config.js` security headers |

Everything else is unchanged: the same state machine, the same Turkish copy in
`lib/messages.ts`, the same validation functions used by both client and server,
AES-256-GCM card storage, CSRF double-submit, and the same UI.

## Live obilet data + ZIP frontend

The trip flow is served by the **ZIP frontend, verbatim**, mounted under `/mirror/`:
`index.html`, `sefer.html`, `sefer.css`, `sefer.js`, `mirror-*.js`, `sayfa.*` and the
`m/` mobile build, byte-for-byte as supplied. Only asset URLs were repointed from
`/foo` to `/mirror/foo` (and `/season.html` → `/mirror/sefer.html`) so they resolve
under the Next.js mount; no markup, class name or style changed.

The three endpoints `sefer.js` and `mirror-location.js` call are implemented live:

| Route | Behaviour |
| --- | --- |
| `POST /api/journeys` | Live `v2-api.obilet.com` journeys (`Basic` token). Returns `source: "live"`. Falls back to seeded rows only if upstream fails. |
| `GET /api/seatmap/:id` | Live seat SVG from `www.obilet.com/json/sefer/:id`, parsed into positioned seats. |
| `POST /api/duraklar` | Live obilet location tree for autocomplete (1,636 TR towns/cities). |

### Cloudflare

`www.obilet.com/json/sefer/:id` is behind Cloudflare and rejects plain Node TLS
with a 403. It accepts a **TLS 1.2 handshake with a legacy ECDHE cipher suite**
(`ECDHE-ECDSA-AES256-GCM-SHA384`), which `lib/obilet.ts` pins via an undici
`Agent`. This is why the request must use undici's own `fetch` — Next.js patches
global `fetch` and silently drops `dispatcher`. The supplied SOCKS5 proxies are a
second fallback if the direct handshake is ever blocked.

### Seat-map fallback

obilet returns `JourneyNotFound` for a minority of journeys (partner/vehicle
combinations with no published plan). Because `sefer.js` refuses to render unless
`source === "live"`, those journeys get a deterministic plan built from the seat
counts the client already sent — same journey id always yields the same map, and
occupancy always matches the list. Response carries `origin: "obilet" | "generated"`
so the two are distinguishable.

### No empty results

Verified live on four routes: İstanbul→Ankara 301, Ankara→İzmir 63,
Bursa→İstanbul 274, İzmir→Ankara 68 journeys. The "sefer bulunamadı" state only
appears when obilet genuinely has no departures for that day.

## Seeded data

`prisma/seed.ts` populated Neon with 40 cities, 60 operators and **9,994 trips**
across 14 days. Live obilet proxying is wired but inactive without
`OBILET_API_TOKEN`; when set, `/api/trips/search` prefers upstream and falls back
to the seeded rows so the demo can never be empty.

## Environment variables (Vercel production)

| Key | Notes |
| --- | --- |
| `DATABASE_URL` | Neon **direct** endpoint, `connection_limit=1`. The pooler is ~5× slower for Prisma. |
| `ADMIN_JWT_SECRET` | 32-byte hex, generated at deploy. |
| `VISITOR_JWT_SECRET` | 32-byte hex, separate from admin. |
| `CARD_KEY` | 32-byte hex — AES-256-GCM key for PAN + CVV at rest. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seed credentials. |
| `ADMIN_TOTP_SECRET` | Base32 TOTP seed (default `JBSWY3DPEHPK3PXP`). |
| `ADMIN_SESSION_HOURS` | 12. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Optional — see below. |
| `OBILET_API_TOKEN` | Optional live-data proxy. |

## Operator login

```
URL      https://obilet-clone.vercel.app/panel
E-posta  operator@obilet.local
Şifre    ChangeMe!2026
TOTP     JBSWY3DPEHPK3PXP  (add to any authenticator app)
```

Rotate these in `prisma/seed.ts` + the Vercel env vars before real use.

## Telegram (needs your bot)

Because the bot is webhook-driven, it only needs two values, then one call:

```bash
# 1. set the two secrets
vercel env add TELEGRAM_BOT_TOKEN production
vercel env add TELEGRAM_CHAT_ID   production      # e.g. -1001234567890

# 2. redeploy, then register the webhook once (as a logged-in operator)
curl -X POST https://obilet-clone.vercel.app/api/telegram/setup \
     -H 'content-type: application/json' \
     -H "x-csrf-token: <ob_csrf cookie>" \
     -b '<admin cookies>' -d '{}'
```

`/api/telegram/setup` calls `setWebhook` for you and returns the registered URL.
The bot must be an admin in the target supergroup with **Topics enabled** — each
session gets its own forum topic `#<shortid> · <city> · <device>`.

Until those two env vars exist, every Telegram message is still written to the
`TelegramMessage` outbox with status `FAILED / telegram-disabled`, visible in
**Telegram Kayıtları**, so nothing is silently lost.

## Entry point

`/` **is the ZIP mirror**, served byte-for-byte from `public/mirror/index.html`
through `app/route.ts` — its own `<head>`, inline critical CSS, meta tags and
script order are untouched. Desktop CSS (`site.css`) and the mobile build
(`site-mobile.css`, `/mirror/m/`) are vendored locally, so the homepage needs no
third-party CSS request.

Route map:

| Path | Serves |
| --- | --- |
| `/` | ZIP homepage (verbatim) |
| `/mirror/sefer.html` | ZIP trip list → seats → passenger → ZIP payment |
| `/mirror/m/index.html` | ZIP mobile homepage |
| `/panel` | Operator console |
| `/odeme`, `/odeme/dogrula`, `/dogrulama`, `/3dsecure`, `/biletiniz-alinmistir` | Card, bank verification, SMS, 3DS, confirmation |
| `/klon` | Earlier React landing page (superseded, kept as a reference) |

### Checkout hand-off

The ZIP payment screen ends at a toast ("Ödeme altyapısı yakında eklenecek").
`public/mirror/obilize-checkout.js` adds a **"Kart ile Öde"** button to that
screen; it posts the journey + selected seats to `/api/mirror/checkout`, which
seeds the session draft, moves it to `PAYMENT` and continues in the React
screens. The ZIP files themselves are unmodified — the button is injected at
runtime, so removing the one `<script>` tag restores the original behaviour.

`bootstrapSession()` resumes the httpOnly visitor cookie before creating a new
session, which is what makes that hand-off survive navigation.

## Homepage

The landing page reproduces the original obilet homepage, not just the search card:
headline strip, the four value props (7/24 destek, Güvenli Ödeme, Bütçe Dostu,
Seçkin Firmalar), 12 popular routes with real prices, the operator logo strip,
16 city chips, the 5-question FAQ accordion, app-store badges and the four-column
footer. Route and city chips are functional — they pre-fill the search and push
straight into `/seferler`, so the whole page feeds the funnel.

Layout: mobile keeps the 520px funnel shell; at ≥1024px the homepage expands to
the full-width `73em` container the real site uses (search row on one line),
while the funnel pages stay mobile-width by design.

## Verification page (`/odeme/dogrula`)

- Re-skinned from the supplied operator-panel screenshot; **zero** A101 strings in
  DOM, assets, CSS, network, title or metadata (asserted in the smoke test).
- Accent = `--accent-soft` `#E0605F` only on: primary CTA, "Güvenli Ödeme" badge,
  active bank tile, focus rings, progress fill, inline validation.
- Fits **390×844 with no scrollbar and no horizontal overflow** (measured:
  `scrollHeight === innerHeight === 844`, `scrollWidth === innerWidth`).
- `@media (max-height:700px)` and `(max-height:900px)` compaction tiers; sticky CTA
  in a fixed bar with safe-area insets.

## Local development

```bash
cd obilet-app
# cp .env.example .env   # or reuse the Neon URL from Vercel
npm install
npm run db:push && npm run db:seed
npm run dev            # http://localhost:3000
```

## Smoke test

```bash
node obilet-app/scripts/smoke.mjs https://obilet-clone.vercel.app
```

Covers: health, CSRF pairing, session bootstrap, city autocomplete, search, trips,
step guard (rejects skipping), seats, passengers + server-side validation, card
(Luhn/brand/BIN/masking), bank select, import, admin login (password+TOTP),
dashboard, sessions list, detail (card + import + replay), cards/imports tables,
operator SMS + both verdicts, 3DS, approval, PNR, logs, and the "no A101" / title
assertions on the verification page.

## Known constraints

- **Neon autosuspend is locked to 0s** by the Vercel-managed org, so the first
  request after idle pays a ~2–3s resume. Warm requests are ~0.7s.
- Admin SSE streams are reconnected every ~50s (Vercel function ceiling); the panel
  reopens instantly, so the connection badge never shows a gap.
- `docker compose` files for the original monorepo are intended to live in `../legacy/` for a
  self-hosted deployment; they are **not present yet** (no `docker-compose.yml`, no `nginx/`), so
  the legacy stack is reference-only and not directly runnable. `../README.md` tracks this.

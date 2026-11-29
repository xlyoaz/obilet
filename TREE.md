# File tree

Obilet.com clone. Two separate projects live here, each in its own top-level directory:

- `obilet-app/` — **the live product.** Self-contained Next.js 14 app on Vercel (route handlers instead of Express, long-poll/SSE instead of WebSockets, Postgres instead of Redis). This is the one that matters.
- `legacy/` — the original npm-workspace monorepo (Express API + Next.js site + shared package). Not built or deployed; kept as the reference implementation and as the base for a future self-hosted install. Its own `README.md`, `package.json` and lockfile live inside it.

The root holds no manifest of its own: `obilet-app/` and `legacy/` are independent npm projects, each with its own lockfile and `node_modules`.

Generated output (`node_modules/`, `.next/`, `.vercel/`, `*.tsbuildinfo`) is omitted.

## Root

| Path | Purpose |
| --- | --- |
| `TREE.md` | This file. |
| `README.md` | Which project to use, how to run each, and the duplication pitfalls. |
| `obilet-app/**` | Production Next.js app, independently installed and deployed — see below. |
| `legacy/**` | The whole legacy workspace — see below. |

There is no `docker-compose.yml` and no `nginx/` directory in this repo yet.

## `legacy/`

| Path | Purpose |
| --- | --- |
| `README.md` | How to run the legacy stack, its gaps, and the drift pitfalls. |
| `package.json` | Workspace root for `apps/*` + `packages/*`. Builds/typechecks the packages; its `dev` script runs API + site together. |
| `package-lock.json` | Locked dependency graph for the legacy workspace. |
| `.env.example` | Legacy stack environment template: Postgres, Redis, JWT/card secrets, Telegram, obilet upstream, admin IP allowlist. `obilet-app` has its own separate template. |
| `scripts/smoke.mjs` | End-to-end HTTP smoke test against a running Express API (`:4000`): CSRF, session, search, seats, card, import, OTP both verdicts, 3DS, approval, admin login/dashboard. `obilet-app/scripts/smoke.mjs` is the separate, newer one. |
| `apps/api/**` | Express + `ws` + Redis API (`legacy/apps/api`). Not built or deployed. |
| `apps/site/**` | Next.js site of the monorepo (`legacy/apps/site`). Not built or deployed. |
| `packages/shared/**` | Shared state machine, messages, DTOs and validation (`legacy/packages/shared`). |

## `legacy/packages/shared/`

Compiled to `dist/` and imported by both `legacy/apps/api` and `legacy/apps/site`.

| Path | Purpose |
| --- | --- |
| `src/index.ts` | Barrel re-exporting messages, steps, validation and types. |

> These four modules are **unused duplicates**: `obilet-app` imports its own `obilet-app/lib/*`
> copies, which are currently byte-identical. Edit both sides or they drift.
| `src/steps.ts` | The funnel state machine: `STEPS`, `NEXT_STEP`, `BACK_STEP`, route map, Turkish step labels, `canVisitorAdvance`, `canOperatorForce`, SMS attempt cap. |
| `src/validation.ts` | Client+server mirror rules: TCKN checksum, passport, name, Luhn, card brand, expiry, phone, e-mail, OTP format. |
| `src/types.ts` | All DTOs and wire types: session, trip, card, import, order, admin rows, WS messages, operator commands. |
| `src/messages.ts` | Every Turkish user-facing string, plus `format()` interpolation. Identical to `obilet-app/lib/messages.ts`. |
| `dist/*.{js,d.ts}` | Built output of the five modules above. |
| `package.json`, `tsconfig.json` | Package manifest and CommonJS build config. |

## `legacy/apps/api/`

Express server of the compose stack. Entry: `src/server.ts` mounts `/api/admin`, `/api/me`, `/api/upload`, then the public router.
w
| Path | Purpose |
| --- | --- |
| `src/server.ts` | HTTP + WS bootstrap: helmet, CORS, cookies, CSRF guard, router mounting, `/health`, 404/error handlers. |
| `src/config.ts` | Loads and validates environment variables; fails fast on missing secrets. |
| `src/db.ts` | Prisma client singleton. |
| `src/redis.ts` | Redis client, channel names, rrweb buffer, trip cache, rate-limit counters, pub/sub. |
| `src/routes/public.ts` | `GET /csrf`, `POST /session`, `GET /cities`, `GET /operators`, `POST /trips/search`, `GET /trips/:id`. |
| `src/routes/me.ts` | Visitor router behind `requireVisitor`: state, search, trip, seats, passengers, card, bank, import, OTP, 3DS, step, confirmation, replay, poll. |
| `src/routes/visitor.ts` | All funnel business logic for the routes above: draft merges, validation, step transitions, order completion. |
| `src/routes/admin.ts` | Operator API: login/logout, dashboard, session list/detail, step/verdict/SMS/action/notes/flag-card, replay, cards CSV, imports, SMS and Telegram logs, settings, trips, health. |
| `src/routes/upload.ts` | `POST /import-file` (multer, sha256, size/type checks) and `POST /import-submit`. |
| `src/services/session.ts` | Session creation, signed visitor JWT/cookie, draft helpers, `requireVisitor`, step updates, event append. |
| `src/services/adminAuth.ts` | Admin password+TOTP auth, JWT issue/verify, `requireAdmin`, IP allowlist. |
| `src/services/crypto.ts` | AES-256-GCM for PAN/CVV, OTP generation, timings. |
| `src/services/csrf.ts` | Double-submit CSRF token issue and guard middleware. |
| `src/services/geo.ts` | UA parsing and IP geolocation/metadata. |
| `src/services/otp.ts` | OTP issue/verify against Redis with TTL and attempt cap. |
| `src/services/orders.ts` | Writes the terminal order and flips card status. |
| `src/services/trips.ts` | Trip search with Redis cache, city/operator lookups, live-vs-seed source tagging. |
| `src/services/commandBus.ts` | Applies operator actions, persists commands, fans out over Redis. |
| `src/services/realtime.ts` | WS server for visitor and admin channels, presence, rrweb relay, DTO broadcast. |
| `src/services/telegram.ts` | Telegram bot: forum topics per session, card/import/SMS/3DS cards, callback handling, retries. |
| `src/services/ratelimit.ts` | Read/search/session/login/sensitive rate limiters. |
| `src/types/ua-parser-js.d.ts` | Type shim for `ua-parser-js`. |
| `prisma/schema.prisma` | Postgres models: AdminUser, City, Operator, Trip, Session, Event, Card, SmsLog, BankImport, TelegramMessage, Order, Note, Setting, ReplayChunk, OperatorCommand. |
| `prisma/seed.ts` | Deterministic seed: 40 cities, 60 operators, ~10k trips over 14 days, admin user. |
| `prisma/migrations/20261128000000_init/migration.sql` | Initial DDL with enums and indexes. |
| `prisma/migrations/migration_lock.toml` | Prisma migration provider lock. |
| `package.json`, `tsconfig.json` | Scripts (dev/build/typecheck/migrate/seed) and TS config. |

## `legacy/apps/site/`

Next.js App Router site of the monorepo (pre-Vercel). Mirrors the `obilet-app` funnel but talks to the Express API and uses WebSockets.

| Path | Purpose |
| --- | --- |
| `app/layout.tsx` | Root layout: metadata, favicon, `globals.css`. |
| `app/page.tsx` | Landing page. |
| `app/seferler/page.tsx` | Trip results, reads query params. |
| `app/operator/page.tsx` | Operator/amenity pick. |
| `app/koltuk/page.tsx` | Seat map. |
| `app/yolcu/page.tsx` | Passenger details. |
| `app/odeme/page.tsx`, `app/odeme/dogrula/page.tsx`, `app/odeme/hata/page.tsx` | Card entry, bank verification, failure. |
| `app/dogrulama/page.tsx`, `app/3dsecure/page.tsx`, `app/biletiniz-alinmistir/page.tsx` | OTP, 3DS, confirmation. |
| `app/panel/layout.tsx`, `app/panel/page.tsx` | Admin panel shell and entry. |
| `app/*.css` | `globals`, `tokens`, `fonts`, `flow`, `home`, `sms`, `three-ds`, `verify`, `panel/panel` stylesheets. |
| `components/*.tsx` | One view per funnel step (`LandingView`, `TripsView`, `SeatsView`, `PassengerView`, `PaymentView`, `VerifyView`, `SmsView`, `ThreeDsView`, `ConfirmationView`, `FailureView`, `OperatorView`), plus `FunnelProvider` (state + command channel), `Recorder` (rrweb), `SiteHeader`, `SearchControls`, `ToastHost`, `ObiletLogo`. |
| `components/panel/*.tsx` | Admin UI: `PanelApp`, `LoginGate`, `Dashboard`, `SessionsTable`, `SessionDetail`, `CardsTable`, `ImportsTable`, `SmsLogTable`, `TelegramLogTable`, `TripsTable`, `SettingsPanel`. |
| `lib/api.ts`, `lib/admin.ts` | Fetch wrappers for visitor and admin APIs (CSRF, tokens, error typing). |
| `lib/socket.ts` | WebSocket client for the Express realtime server. |
| `lib/cities.ts` | 81 provinces with obilet location ids and aliases. |
| `lib/params.ts` | Query-param → trip-params coercion. |
| `public/obilet/**` | Vendored assets: bank logos, card marks, Roboto subsets, operator logos, favicon, `site.css`, `sefer.css`. |
| `next.config.js`, `postcss.config.js`, `tailwind.config.js`, `tsconfig.json`, `next-env.d.ts` | Build configuration; Tailwind limited to the panel. |
| `package.json` | Dev/build/start/typecheck scripts. |

## `obilet-app/`

The Vercel deployment. Same funnel and panel, serverless infrastructure, live obilet data proxy, and a byte-for-byte mirror of the original obilet front end.

### App routes & pages

| Path | Purpose |
| --- | --- |
| `app/layout.tsx` | Root layout: meta/OG tags, favicon, `globals.css`. |
| `app/route.ts` | `GET /` — streams `public/mirror/index.html` verbatim (own `<head>`, inline CSS, script order). |
| `app/klon/page.tsx` | Earlier fully-React landing page, kept for reference. |
| `app/seferler/page.tsx`, `app/operator/page.tsx`, `app/koltuk/page.tsx`, `app/yolcu/page.tsx` | Results, operator, seats, passengers. |
| `app/odeme/page.tsx`, `app/odeme/dogrula/page.tsx`, `app/odeme/hata/page.tsx` | Card entry, bank verification, failure. |
| `app/dogrulama/page.tsx`, `app/3dsecure/page.tsx`, `app/biletiniz-alinmistir/page.tsx` | OTP, 3DS, confirmation. |
| `app/panel/layout.tsx`, `app/panel/page.tsx` | Operator console shell and entry. |
| `app/globals.css` | Imports fonts/tokens/flow/home/home-sections + reset. |
| `app/tokens.css` | Design tokens lifted from the ZIP stylesheet. |
| `app/fonts.css` | Local Roboto `@font-face` (no CDN). |
| `app/flow.css` | Funnel geometry: 520px shell, sticky header, route bar, card radii. |
| `app/home.css`, `app/home-sections.css` | Landing card and full homepage section geometry. |
| `app/sms.css`, `app/three-ds.css`, `app/verify.css` | OTP, bank-branded 3DS and verification-page styles. |
| `app/panel/panel.css` | Panel-only Tailwind layer with its own reset scope. |

### `app/api/**` — route handlers

All declare `runtime = 'nodejs'` and `dynamic = 'force-dynamic'`.

| Path | Purpose |
| --- | --- |
| `api/session/route.ts` | `POST` — bootstrap visitor session, set httpOnly cookie. |
| `api/csrf/route.ts` | `GET` — issue the double-submit CSRF pair. |
| `api/me/route.ts` | `GET` — authoritative funnel state for the caller. |
| `api/me/search`, `me/trip`, `me/seats`, `me/passengers`, `me/card`, `me/bank`, `me/import`, `me/import-file`, `me/otp`, `me/three-ds`, `me/step` | `POST` — one handler per funnel mutation (import-file stores the upload + sha256). |
| `api/me/confirmation/route.ts` | `GET` — order/PNR for the confirmation screen. |
| `api/me/poll/route.ts` | `POST` — 3s long-poll draining queued operator commands. |
| `api/me/heartbeat/route.ts` | `POST` — presence ping keeping the admin online dot green. |
| `api/me/field/route.ts` | `POST` — debounced field values streamed to the operator. |
| `api/me/replay/route.ts` | `POST` append rrweb chunk / `GET` read the replay. |
| `api/mirror/checkout/route.ts` | `POST` — hands the ZIP seat selection into the React funnel at `PAYMENT`. |
| `api/cities/route.ts`, `api/operators/route.ts` | `GET` — seeded city/operator lookups. |
| `api/trips/search/route.ts` | `POST` — seeded trip search with upstream fallback. |
| `api/journeys/route.ts` | `POST` — live `v2-api.obilet.com` journeys, falls back to seed. |
| `api/seatmap/[id]/route.ts` | `GET` — live obilet seat SVG parsed into positioned seats; deterministic generated fallback. |
| `api/duraklar/route.ts` | `POST` live location autocomplete / `GET` bundled TR tree. |
| `api/health/route.ts` | `GET` — liveness probe (DB row counts). |
| `api/telegram/setup/route.ts` | `POST`/`DELETE` — register/remove the bot webhook. |
| `api/telegram/webhook/route.ts` | `POST`/`PUT` — bot updates, callback queries, forum topics. |
| `api/admin/login/route.ts`, `api/admin/logout/route.ts`, `api/admin/me/route.ts` | Admin auth lifecycle. |
| `api/admin/dashboard/route.ts` | Aggregate counters and live feed. |
| `api/admin/stream/route.ts` | SSE feed for the panel (reconnected by the client). |
| `api/admin/sessions/route.ts`, `api/admin/sessions/[id]/route.ts` | Session list and detail (card, import, events, replay). |
| `api/admin/sessions/[id]/action/route.ts` | Approve, reject, kill, bad-card, continue, retry, SMS send, verdicts. |
| `api/admin/sessions/[id]/flag-card/route.ts`, `.../notes/route.ts` | Card flag and operator notes. |
| `api/admin/cards/route.ts`, `api/admin/cards/export/route.ts` | Card table / CSV export. |
| `api/admin/imports/route.ts`, `api/admin/imports/[id]/file/route.ts` | Import table and stored-file download. |
| `api/admin/sms/route.ts`, `api/admin/telegram/route.ts`, `api/admin/telegram/retry/route.ts` | SMS log, Telegram log, retry/test send. |
| `api/admin/trips/route.ts`, `api/admin/settings/route.ts` | Trip browser and runtime settings. |

### `components/`

| Path | Purpose |
| --- | --- |
| `FunnelProvider.tsx` | Context: session state, step guard, commands, toasts; mounts `Recorder` and the poll socket. |
| `LandingView.tsx`, `HomeSections.tsx` | Search card and homepage sections (routes, logos, FAQ, footer). |
| `SearchControls.tsx` | City/date/passenger search row with autocomplete. |
| `TripsView.tsx`, `OperatorView.tsx`, `SeatsView.tsx` | Results, operator, seat map. |
| `PassengerView.tsx`, `PaymentView.tsx`, `VerifyView.tsx` | Passenger form, card form, bank verification. |
| `SmsView.tsx`, `ThreeDsView.tsx` | OTP and 3DS screens. |
| `ConfirmationView.tsx`, `FailureView.tsx` | PNR ticket and failure screen. |
| `SiteHeader.tsx`, `ObiletLogo.tsx`, `ToastHost.tsx` | Header, wordmark sprite, toast surface. |
| `Recorder.tsx` | rrweb recorder batching DOM events to `/api/me/replay`. |
| `panel/PanelApp.tsx` | Panel shell, auth gate and SSE subscription. |
| `panel/LoginGate.tsx` | Password + TOTP login form. |
| `panel/Dashboard.tsx` | Live counters and session feed. |
| `panel/SessionsTable.tsx`, `panel/SessionDetail.tsx` | Session list and detail with operator controls. |
| `panel/CardsTable.tsx`, `panel/ImportsTable.tsx`, `panel/SmsLogTable.tsx`, `panel/TelegramLogTable.tsx`, `panel/TripsTable.tsx` | Data tables. |
| `panel/SettingsPanel.tsx` | Runtime settings editor. |

### `lib/`

| Path | Purpose |
| --- | --- |
| `api.ts` | Visitor fetch wrapper: CSRF, bearer token, session bootstrap/resume, `useSessionState`, card logos, upload. |
| `admin.ts` | Admin fetch wrapper and hooks (user, blip, relative time, copy, local settings). |
| `http.ts` | Route-handler kit: JSON/fail helpers, CSRF check, `requireVisitor`/`requireAdmin`, session creation, events, step writes, command queue. |
| `auth.ts` | JWT sign/verify for visitor and admin, cookie options, AES-256-GCM secrets, OTP generation. |
| `db.ts` | Prisma singleton tuned for Neon (direct endpoint, `connection_limit=1`). |
| `funnel.ts` | Funnel domain logic: DTOs, state build, step transitions, card/import/OTP/3DS handlers, operator action application, order completion. |
| `session.ts` | Session id generator, draft read/merge shape. |
| `socket.ts` | `VisitorSocket` (3s poll + heartbeat) and `AdminSocket` (SSE). |
| `steps.ts` | Local copy of the shared state machine. |
| `messages.ts` | Local copy of all Turkish copy. |
| `types.ts` | Local copy of DTO/wire types. |
| `validation.ts` | Local copy of validation rules. |
| `shared.ts` | Barrel re-exporting messages, steps, validation, types. |
| `banks.ts` | Bank catalogue with BIN ranges and brand colours. |
| `cities.ts` | Provinces with obilet ids, aliases, recent-search storage. |
| `geo.ts` | UA parsing and IP geolocation. |
| `obilet.ts` | Live obilet client: Basic-auth JSON API, pinned legacy-TLS undici agent for Cloudflare, SOCKS fallback, seat-plan parser. |
| `telegram.ts` | Bot API: topic creation, card formatting, outbox rows, retry, webhook registration. |
| `trips.ts` | Trip search (seed + live), city/operator queries. |
| `params.ts` | Query-param → trip-params coercion. |

### Supporting files

| Path | Purpose |
| --- | --- |
| `prisma/schema.prisma`, `prisma/seed.ts` | Data model and deterministic demo seed. |
| `scripts/smoke.mjs` | Production smoke test (includes the "no A101" verification-page assertions). |
| `public/mirror/index.html` | ZIP desktop homepage served at `/`. |
| `public/mirror/m/index.html` | ZIP mobile homepage. |
| `public/mirror/sefer.html`, `sefer.css`, `sefer.js` | ZIP trip → seat → passenger → payment flow. |
| `public/mirror/sayfa.html`, `sayfa.css`, `sayfa.js`, `sayfa-data.js` | ZIP static content pages with embedded campaign/blog/FAQ data. |
| `public/mirror/mirror-api-bridge.js` | Repoints ZIP upstream URLs at local handlers. |
| `public/mirror/mirror-location.js`, `mirror-city.js` | Location autocomplete against `/api/duraklar`. |
| `public/mirror/mirror-search-prime.js`, `mirror-slogan-init.js`, `mirror-home-bootstrap.js`, `mirror-links.js` | Homepage search priming, slogan rotation, bootstrap classes, link interception. |
| `public/mirror/obilize-checkout.js` | Injects the "Kart ile Öde" hand-off button into the ZIP payment screen. |
| `public/mirror/mirror-page.css`, `mirror-responsive.css`, `site.css`, `site-mobile.css`, `m/mirror-mobile.css`, `m/mirror-mobile.js` | Vendored desktop/mobile ZIP styles and mobile behaviour. |
| `public/mirror/data/tr-locations.json` | Bundled 1,636-entry TR location tree for offline autocomplete. |
| `public/mirror/m/obilet-app-icon.jpg`, `public/mirror/m/cekilis-banner.png` | Mobile home app icon and giveaway banner image. |
| `public/mirror/{banks,cards,fonts,ops}/`, `public/mirror/favicon.svg` | Vendored bank/card logos, Roboto subsets, operator logos, favicon. |
| `public/obilet/**` | Same assets namespaced for the React screens. |
| `.env.example` | Vercel environment template (Neon DSN, JWT/card secrets, admin seed, Telegram, obilet token). |
| `.env`, `.env.local` | Local values (Neon credentials, Vercel OIDC token, local Postgres override); git-ignored. |
| `.gitignore` | Ignores `node_modules`, `.next`, env files, `.vercel`, build info. |
| `.vercel/project.json`, `.vercel/README.txt` | Vercel project/org linkage — the deployment target is pinned here. |
| `next.config.js` | Security headers, external Prisma/bcrypt/otplib packages, immutable cache for `/obilet` and `/mirror`. |
| `tailwind.config.js` | Panel-scoped Tailwind theme (brand + accent tones, Roboto). |
| `postcss.config.js` | Tailwind + autoprefixer. |
| `tsconfig.json`, `next-env.d.ts` | TS config with `@/*` path alias. |
| `types/ua-parser-js.d.ts` | Type shim for `ua-parser-js`. |
| `package.json`, `package-lock.json` | Scripts (dev/build/typecheck/db:push/db:seed/smoke) and locked deps. |
| `README.md` | Deployment notes: Vercel architecture, mirror provenance, Cloudflare TLS pinning, seeded data, credentials, route map. |

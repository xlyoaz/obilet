# Legacy stack (reference only)

The original self-hosted implementation of the clone: `apps/api` (Express + `ws` + Redis),
`apps/site` (Next.js front end) and `packages/shared` (state machine, copy, validation, DTOs).
Not built, not deployed, no root `node_modules` yet.

The live product is [`../obilet-app`](../obilet-app). Read its README before comparing the two:
the funnel, panel and Turkish copy are meant to stay identical, only the transport differs.

## Layout

    apps/api/          Express + ws + Redis API (:4000)
    apps/site/         Next.js front end (:3000), proxies /api/* and /rt to :4000
    packages/shared/   Shared modules, compiled to dist/ and imported by both apps
    scripts/smoke.mjs  HTTP smoke test against a running API (:4000)

This directory is the npm workspace root; `apps/*` and `packages/*` are the workspace globs.

## Running it

Requires a reachable Postgres and Redis.

```bash
npm install
npm run prisma:generate
npm run migrate
npm run seed
npm run dev        # API :4000, site :3000
```

`apps/site` proxies `/api/*` and `/rt` to `localhost:4000` through `next.config.js` rewrites.
Both projects default to port 3000, so while `../obilet-app` is running start the site with
`cd apps/site && npx next dev -p 3100`.

## Known gaps

- **No `docker-compose.yml` and no `nginx/`.** Earlier docs refer to them; neither is tracked.
  A self-hosted run needs both written before it is deployable.
- The tree has never been installed from a clean clone.
- `@obilet/shared` is resolved as the stale built `dist/`; it must be rebuilt (`npm run build -w
  @obilet/shared`) before `apps/*` changes take effect.
- `apps/api` has a Prisma migration (`20261128000000_init`); `../obilet-app` has none and relies on
  `prisma db push`, so the two schemas drift by hand.
- `packages/shared/src/{messages,steps,validation,types}.ts` duplicate `../obilet-app/lib/{...}.ts`
  byte for byte. Edit both sides or they diverge silently.

## Verification

```bash
node scripts/smoke.mjs http://localhost:4000
```

Covers CSRF, session, search, seats, card, import, OTP both verdicts, 3DS, approval, admin
login and dashboard.

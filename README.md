# Obilet Clone

## Which project do I work in?

**`obilet-app/`. Always.** It is the deployed product.

```bash
cd obilet-app
cp .env.example .env      # fill DATABASE_URL + the three secrets
npm install
npm run db:push && npm run db:seed
npm run dev               # http://localhost:3000
```

Operator console: `/panel` — `operator@obilet.local` / `ChangeMe!2026`, TOTP `JBSWY3DPEHPK3PXP`.
Full deployment notes, architecture and constraints: [`obilet-app/README.md`](obilet-app/README.md).

## The repository is not a single workspace

The root `package.json` declares workspaces for `apps/*` and `packages/*`. It does **not** include
`obilet-app/`, which is a standalone npm project with its own lockfile and `node_modules`.

| Path | Status | Notes |
| --- | --- | --- |
| `obilet-app/` | **Live** | Next.js 14 on Vercel. Route handlers, long-poll/SSE, Neon Postgres. |
| `apps/api/` | Legacy | Express + `ws` + Redis. Not built or deployed. |
| `apps/site/` | Legacy | Next.js frontend for `apps/api`. Not built or deployed. |
| `packages/shared/` | Legacy | State machine, copy, validation, DTOs. Compiled to `dist/`, tracked. |

`npm install` at the repo root installs the **legacy** tree only. To work on the product you must
`cd obilet-app` first.

## Why the copy exists

The funnel, panel and Telegram bot were originally a compose stack: Express, WebSockets, Redis,
Nginx. Vercel Functions run neither long-lived sockets nor a Redis-backed pub/sub, so `obilet-app/`
re-implements the same product on infrastructure Vercel can host. Behaviour and Turkish copy are
intended to be identical; only the transport differs.

The legacy stack is retained as the reference implementation and as a fallback if the app ever
needs to be self-hosted on long-lived processes.

## Legacy stack (reference only)

Requires a reachable Postgres and Redis.

```bash
# from the repo root
npm install
npm run prisma:generate
npm run migrate
npm run seed
npm run dev        # API :4000, site :3000
```

`apps/site` proxies `/api/*` and `/rt` to `localhost:4000` through `next.config.js` rewrites.

**Do not run both projects at once** — `apps/site` and `obilet-app` both default to port 3000.
Start the legacy site with `PORT=3100 npm run dev -w @obilet/site` when comparing.

### Known gaps in the legacy stack

- **No `docker-compose.yml` and no `nginx/`.** Earlier docs refer to them; neither is tracked.
  A self-hosted run needs both written before it is deployable.
- No root `node_modules`; the tree has never been installed from a clean clone.
- `@obilet/shared` is resolved as the stale built `dist/`; it must be rebuilt (`npm run build -w
  @obilet/shared`) before `apps/*` changes take effect.
- `apps/api` has a Prisma migration (`20261128000000_init`); `obilet-app` has none and relies on
  `prisma db push`, so the two schemas drift by hand.

## Pitfalls when editing the live app

- `packages/shared/src/{messages,steps,validation,types}.ts` and `obilet-app/lib/{...}.ts` are
  currently **byte-identical duplicates**. `obilet-app` imports its own copies and never resolves
  the package. A change to funnel copy, step rules or validation must be applied in both places,
  or the two diverge silently.
- Deploy with `vercel --cwd obilet-app` (or from inside the directory). Pointing Vercel at the repo
  root builds the legacy workspace instead.
- `obilet-app` holds no migrations; schema changes reach production via `npm run db:push`, which is
  destructive to unbacked-up columns.

## Verification

```bash
node obilet-app/scripts/smoke.mjs http://localhost:3000
```

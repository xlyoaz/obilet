# Obilet Clone

Two separate projects live in this repo. They share Turkish copy and funnel rules, but
nothing else: different infrastructure, different lockfiles, different deploy targets.

```
obilet-app/   the live product   — Next.js 14 on Vercel, Postgres. Start here.
legacy/       reference only     — Express + Redis + Next.js workspace, not deployed.
```

**Work in `obilet-app/` unless you are explicitly touching the legacy stack.**

```bash
cd obilet-app
# cp .env.example .env      # fill DATABASE_URL + the three secrets
npm install
npm run db:push && npm run db:seed
npm run dev               # http://localhost:3000
```

Operator console: `/panel` — `operator@obilet.local` / `ChangeMe!2026`, TOTP `JBSWY3DPEHPK3PXP`.
Full deployment notes, architecture and constraints: [`obilet-app/README.md`](obilet-app/README.md).

Smoke test against the deployment:

```bash
node obilet-app/scripts/smoke.mjs https://obilet-clone.vercel.app
```

## `legacy/`

A self-contained npm workspace (`legacy/package.json`, its own lockfile) with `apps/api/`
(Express + `ws` + Redis), `apps/site/` (Next.js front end) and `packages/shared/`. It is the
original compose-stack implementation, kept as the reference and as the base for a future
self-hosted install.

```bash
cd legacy
npm install
npm run prisma:generate
npm run migrate
npm run seed
npm run dev        # API :4000, site :3000
```

See [`legacy/README.md`](legacy/README.md) for what works, what is missing (no
`docker-compose.yml`, no `nginx/`) and the drift pitfalls.

## Why the copy exists

The funnel, panel and Telegram bot were originally a compose stack: Express, WebSockets, Redis,
Nginx. Vercel Functions run neither long-lived sockets nor a Redis-backed pub/sub, so
`obilet-app/` re-implements the same product on infrastructure Vercel can host. Behaviour and
Turkish copy are intended to be identical; only the transport differs. The legacy stack remains
the fallback if the product ever needs to be self-hosted on long-lived processes.

`legacy/packages/shared/src/{messages,steps,validation,types}.ts` and `obilet-app/lib/{...}.ts` are
currently **byte-identical duplicates** — `obilet-app` imports its own copies and never resolves
the package. A change to funnel copy, step rules or validation has to be applied in both places.

## Ports

Both projects default to port 3000. Do not run them at once; start the legacy site on 3100 with
`cd legacy/apps/site && npx next dev -p 3100` when comparing.

Deploy with `vercel --cwd obilet-app` (or from inside the directory). Pointing Vercel at the repo
root builds the legacy workspace instead.

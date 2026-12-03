# KART web

Role-based campus commerce front-end: Next.js 16, TypeScript, Tailwind 4. It runs against an in-browser mock backend (`src/mock`) that mirrors what the FastAPI services will enforce. KC is simulated; no real money moves.

The project overview, screenshots, full licence tables and deployment notes are in the [root README](../README.md). This file covers the web package itself.

## Run
```
npm install
npm run dev          # http://localhost:3000, then pick a demo user at /login
npm run lint         # tsc --noEmit
npm test             # 176 unit/integration tests (Vitest)
npm run build && npm start -- -p 3100
npm run test:e2e     # real-browser walkthrough of every role (needs Chrome; set CHROME_PATH, BASE_URL)
```

## What's here
| Area | Where |
|---|---|
| Roles, permissions, nav, route guards | `src/rbac/policy.ts` ([docs](docs/rbac.md)) |
| Double-entry ledger and posting rules | `src/ledger/` ([docs](docs/ledger.md)) |
| Hash-chained audit layer | `src/chain/` ([docs](docs/chain-design.md)) |
| Task board scoring, lifecycle, private chat | `src/lib/scoring.ts`, `src/domain/`, `src/components/ChatThread.tsx` ([docs](docs/task-comms.md)) |
| Mock backend with permission checks | `src/mock/db.ts` |
| Icons8 artwork and shared motion primitives | `src/components/Icon3D.tsx`, `src/components/motion.tsx` |
| PPI boundary (existing partner, deferred) | `src/integrations/ppi.ts` |

Modules: food, Xerox/print, supplies, services, task board (urgent / short-term / long-term), buy-sell-rent with escrow, events with approval and tickets, wallet, orders, vendor consoles by store type, provider hub, campus admin (verification, vendors, events, reports), platform admin (disputes, ledger, audit chain, fraud, users, fees).

## Also included
- Promo codes (platform-funded, ledger-backed), wishlist, product pages with verified-buyer reviews, global cart.
- Light / dark / system theme in Settings (CSS variables in `src/app/globals.css`; generated tokens in `src/app/tokens.generated.css`).
- Icons8 Fluent icons and 3D Fluency illustrations in `public/icons` and `public/art`, self-hosted so the app makes no CDN call at runtime. Shared `motion` primitives (page transitions, staggered cards, sliding tabs, spring dialogs, count-up stats) all honour `prefers-reduced-motion`. Credits: `public/img/CREDITS.md`.
- 176 unit tests (`npm test`) and three browser suites (`npm run test:e2e`).
- **Server mode** (set `DATABASE_URL`, see `.env.example`): username/password sign-in (scrypt, 7-day sessions, lockout after 5 failures), `/api/session` and `/api/action`. Every action runs on the server as the session user, re-checks RBAC, and returns only that user's slice of the data. State writes use optimistic concurrency (version check + replay) instead of one row lock per campus. Setup: `npm run db:init`, then `KART_PASSWORD=... npm run db:account -- <username> <userId>`. Without `DATABASE_URL` the app stays in demo mode.
- Tested with mocked Postgres (action allow-list, RBAC, concurrency, data filtering, auth, lockout). **Not yet run against a live Postgres.**

## Security model
- Route visibility is an allow-list: a path is reachable only through a `NAV` entry the user can see, so a new page cannot ship unguarded by falling through a default.
- Mutating APIs require JSON and reject cross-site requests using Fetch Metadata (`Sec-Fetch-Site`) plus `Origin`/`Host`, including `Origin: null` and same-site subdomains.
- `viewFor` returns only the rows and people attached to the signed-in user; audit data and the full roster stay server-side for non-staff.
- Known gap: the demo build simulates KC and has no production payment, file-storage, or regulatory story yet.

## Before production
The demo build simulates KC and has no production payment, file-storage, or regulatory story yet. Before a real campus rollout: connect a payment processor and payouts, move attachments and print files to object storage, run the Postgres-backed server mode against a managed database with backups, complete a privacy/security review for student data, and replace the legacy `/live` FastAPI workspace with the Next.js services or retire it.

## Licence
GPL-3.0-only. See the [root licence](../LICENSE) and the third-party licence tables in the [root README](../README.md#licence).

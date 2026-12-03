<div align="center">

# KART

**One campus. One wallet. Everything students actually need.**

Campus storefronts, document services, micro-tasks, student resale & rentals, events and peer services — unified behind a role-aware Next.js app and a double-entry KC ledger.

[![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Tests](https://img.shields.io/badge/tests-176%20passing-2E7D32)](#testing)
[![License](https://img.shields.io/badge/license-GPL--3.0--only-1f6feb)](LICENSE)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Architecture](#architecture) · [Security](#security-model) · [Contributing](#contributing) · [Licence](#licence)

</div>

> **Prototype status.** KART simulates money. KC balances are test credits with no monetary value or backing. Payment capture, production file storage, and the regulatory/compliance work needed for a real campus deployment are **not** implemented. See [Known gaps](#known-gaps).

![KART student dashboard](docs/screenshots/dashboard.webp)

---

## Why KART

A campus already has a canteen, a xerox counter, a stationery shop, a lost-and-found, a task board full of WhatsApp messages, and students selling calculators at the end of a semester. KART puts those in one product with one identity, one wallet, and one set of permissions:

- **Students** order food and supplies, print documents, hire each other for errands and tutoring, buy/sell/rent, book events and services.
- **Vendors** run their menu, stock, preparation queue, print queue and settlements from one dashboard.
- **Providers** (verified students) publish services, bid on tasks and manage their reputation.
- **Campus admins** approve vendors, events and student verification, and read campus reports.
- **Platform admins** resolve disputes, inspect the ledger and audit chain, tune fees and watch fraud signals.

## Features

| Area | What works today |
|---|---|
| **Campus storefronts** | Canteen, xerox/print, stationery and merchandise catalogues; cart, promos, wishlist, pickup or delivery, vendor queue, handover codes, buyer reviews. |
| **Print & documents** | Print requests with page/copy/colour/duplex/binding pricing, private file upload, download scoping and a vendor print queue. |
| **Task board** | Anonymous task posts, open/fixed budgets, provider bids, funded assignment, milestones, submit/approve/request-changes, private chat and disputes. |
| **Student market** | Buy, sell and rent listings; reservations, deposits, handover confirmation and cancellation. |
| **Events** | Club events with capped seats, free/paid registration, QR passes and one-time organiser check-in. |
| **Student services** | Offerings by verified providers, funded bookings, delivery of work, approval and dispute resolution. |
| **Wallet & ledger** | Double-entry KC journal rebuilt from postings, derived balances, demo top-up, promos, refunds and per-user transaction history. |
| **Trust & safety** | RBAC with ownership scoping, campus email verification, provider verification, hash-chained audit log, fraud signals and dispute resolution. |
| **Experience** | Global `⌘K` / `Ctrl K` search, mobile bottom tabs, sticky cart, optimistic-feeling toasts, light/dark/system themes, 3D artwork, shared motion primitives, reduced-motion support. |
| **Two run modes** | Zero-setup demo mode in the browser, or server mode with Postgres, real sessions and server-side permission checks. |

## Screenshots

| Student dashboard | Marketplace |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.webp) | ![Marketplace](docs/screenshots/marketplace.webp) |

| Food & canteen | Events |
|---|---|
| ![Food](docs/screenshots/food.webp) | ![Events](docs/screenshots/events.webp) |

| Wallet | Sign in |
|---|---|
| ![Wallet](docs/screenshots/wallet.webp) | ![Login](docs/screenshots/login.webp) |

| Food on mobile | Dashboard on mobile |
|---|---|
| <img src="docs/screenshots/food-mobile.webp" width="320" alt="Food page on a phone" /> | <img src="docs/screenshots/dashboard-mobile.webp" width="320" alt="Dashboard on a phone" /> |

## Roles and permissions

Four roles, 29 discrete permissions, plus a `providerEnabled` capability granted to students after verification. Ownership is checked per resource, not just per role.

| Role | Can do |
|---|---|
| `student` | Shop, print, post and bid on tasks, offer services, list items, register for events, use the wallet, deliver campus orders. |
| `vendor` | Manage their own store, products, stock, order queue and settlements. |
| `campus_admin` | Verify students, approve vendors and events, read campus reports. |
| `platform_admin` | Everything campus admins can do, plus disputes, full ledger, audit chain, fraud view, roles and fee settings. |

Route visibility is an **allow-list**: a page is reachable only through a navigation entry the signed-in user can see. A newly added page cannot become public by accident. See [`src/rbac/policy.ts`](web/src/rbac/policy.ts) and [RBAC notes](web/docs/rbac.md).

## Architecture

```text
                       ┌──────────────────────────────────────────┐
                       │        Next.js 16 App Router (web/)      │
                       │  React 19 · TypeScript · Tailwind CSS 4  │
                       └───────────────┬──────────────────────────┘
                                       │
            ┌──────────────────────────┴───────────────────────────┐
            │                                                      │
   ┌────────▼─────────┐                                  ┌─────────▼──────────┐
   │    Demo mode     │                                  │    Server mode     │
   │ StoreProvider +  │                                  │ /api/auth, /api/   │
   │ localStorage     │                                  │ session, /api/     │
   │ (no database)    │                                  │ action, /api/state │
   └──────────────────┘                                  └─────────┬──────────┘
                                                                   │
                                                         ┌─────────▼──────────┐
                                                         │  Permission-checked │
                                                         │  action gateway     │
                                                         │  (service.ts)       │
                                                         └─────────┬──────────┘
                                                                   │
                                                         ┌─────────▼──────────┐
                                                         │   PostgreSQL 16     │
                                                         │ campus_state JSONB  │
                                                         │ accounts, sessions  │
                                                         └────────────────────┘

   Legacy connected stack (separate, kept for reference):
   /live  ──►  Next.js same-origin proxy  ──►  FastAPI + SQLite  (backend/)
```

**State model.** The domain lives in a typed `Db` snapshot handled by the `Kart` class (`web/src/mock/db.ts`). Every mutation is a method that re-checks permissions and ledger rules. Demo mode persists that snapshot to `localStorage`; server mode stores it in `campus_state.data` and exposes only the caller's slice.

**Concurrency.** Server-mode writes use optimistic concurrency: read the campus row without a lock, commit only if its `version` is unchanged, and replay the action (up to 4 attempts) on conflict. One slow order no longer serialises an entire campus.

### Repository layout

| Path | Contents |
|---|---|
| `web/` | The product: Next.js app, domain logic, RBAC, ledger, audit chain, tests. |
| `web/src/app/` | App Router pages and API routes. |
| `web/src/components/` | UI, motion primitives, Icons8 artwork mappings. |
| `web/src/mock/` | Typed in-browser backend (`Kart`) and seed data. |
| `web/src/server/` | Server-mode auth, action gateway, Postgres store, HTTP guards. |
| `web/src/ledger/`, `web/src/chain/` | Double-entry journal and hash-chained audit layer. |
| `web/public/` | Self-hosted photos, Fluent icons and 3D Fluency artwork. |
| `web/docs/` | RBAC, ledger, audit-chain and task-comms notes. |
| `backend/` | FastAPI + SQLite connected stack used by the `/live` workspace. |
| `docs/screenshots/` | Screenshots used in this README. |
| `KART_AUDIT_REPORT.md`, `PROJECT.md` | Audit report and original architecture blueprint. |

## Quick start

**Requirements:** Node.js 20.9+ and npm. PostgreSQL 16+ is only needed for server mode.

```bash
git clone https://github.com/Ruthvik-Anne/Kart.git
cd Kart
npm run install:web
npm run dev
```

Open <http://localhost:3000/login> and pick any demo persona. No database, account creation or environment file is required.

Demo mode keeps state in `localStorage`, so it survives refreshes and stays in sync across tabs. Clear site data to reset.

### Server mode (PostgreSQL)

Server mode adds real username/password sign-in, server-side sessions and permission checks, and a shared campus database.

```bash
cd web
cp .env.example .env.local          # set DATABASE_URL
npm run db:init                     # apply schema, seed campus "main"
KART_PASSWORD='at-least-12-chars' npm run db:account -- alex u-alex
npm run dev
```

Useful details:

- Passwords are hashed with `scrypt`; sessions are opaque, hashed at rest and expire after 7 days.
- Five failed sign-ins lock the account temporarily; sign-in and sign-up are rate-limited per address.
- `DATABASE_SSL=true` enables certificate-verified TLS.
- Without `DATABASE_URL` the app stays in demo mode and the auth endpoints return a setup message.

## Scripts

Run from the repository root (they delegate to `web/`):

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js dev server on port 3000. |
| `npm run build` | Production build. |
| `npm start` | Serve the production build. |
| `npm run lint` | TypeScript check (`tsc --noEmit`). |
| `npm test` | Legacy smoke test + all 176 web tests. |
| `npm run test:e2e` | Real-browser walkthroughs for every role (needs Chrome; set `CHROME_PATH`, `BASE_URL`). |
| `npm run install:web` | Install `web/` dependencies. |

Inside `web/`: `npm run db:init`, `npm run db:account`, `npm run test:e2e:features`, `npm run test:e2e:retail`.

## Testing

```text
Test Files  15 passed (15)
Tests      176 passed (176)
```

- **Unit / integration (Vitest):** ledger invariants, audit chain, RBAC and route guards, action allow-list, snapshot filtering, credentials, mocked Postgres concurrency, and domain lifecycles.
- **Browser suites (Puppeteer):** student, vendor and admin journeys, feature flows and the retail catalogue.
- **Type check:** `npm run lint`.
- **Build check:** `npm run build`.

CI expectation: `npm run lint && npm test && npm run build` must stay green.

## Security model

- **Allow-list routing.** Unknown paths are denied; every `(app)` page maps to a `NAV` guard. Tested in `policy.test.ts`.
- **Server-authoritative actions.** The client never supplies its own identity. The session user is always the first argument, and every action re-checks permissions and ownership.
- **Explicit action allow-list.** Only named mutations reach the domain layer; everything else is rejected before deserialisation.
- **CSRF / cross-site writes.** Mutating APIs require JSON and reject cross-site requests using Fetch Metadata (`Sec-Fetch-Site`) plus `Origin`/`Host`, including `Origin: null` and same-site subdomains.
- **Minimal snapshots.** Every API route returns the same `viewFor` snapshot: only rows and people attached to the signed-in user, with handover codes sent to the buyer alone. Audit data, the full roster and other students' private workflows stay server-side.
- **Optimistic concurrency.** Version-checked writes with bounded replay prevent lost updates without serialising the whole campus.
- **Upload limits.** File count, size and content handling are bounded before persistence; print files are scoped to their buyer.
- **Rate limits.** Sign-in, sign-up, handover-code attempts and other sensitive endpoints are throttled.

Report a vulnerability privately rather than opening a public issue. There is no bug-bounty programme.

## Accessibility and design

- Keyboard-first navigation, visible focus rings and a skip link.
- Semantic landmarks, labelled controls and dialog focus management.
- `prefers-reduced-motion` disables page transitions, parallax-like movement and spring exits.
- Responsive from 360 px upward with a mobile tab bar and sticky cart.
- Light, dark and system themes driven by CSS variables.
- All artwork and photography is self-hosted — no runtime image CDN, so the demo works offline.

## Deployment

The repository includes two compose files:

| File | Use |
|---|---|
| `compose.yaml` | Development stack: FastAPI + SQLite backend and the Next.js app; `KART_DEMO_MODE=1`, **not for public deployment**. |
| `compose.production.yaml` | Production-shaped stack behind an HTTPS reverse proxy, with OIDC, campus domain restriction, bootstrap admins and `KART_DISABLE_KC=1`. Secrets are required from the environment. |

For the Next.js product itself, any Node host that can run `npm run build` / `npm start` works. Put it behind TLS, set `DATABASE_URL`, and keep the database private. The `/live` FastAPI stack is separate and optional.

## Known gaps

- KC is simulated; there is no payment processor, payout, KYC or tax handling.
- No production object storage for attachments and print files.
- Server mode is tested against mocked Postgres but **has not been run against a live Postgres in CI**.
- The `/live` FastAPI workspace overlaps with the Next.js product and is kept as a reference implementation, not the primary surface.
- `npm audit` reports one high advisory in a transitive `zod` version pulled in by Next.js; track the upstream fix.

## Contributing

1. Fork or branch from `main` (`feat/…`, `fix/…`, `chore/…`).
2. Install with `npm run install:web`.
3. Make the change and add or update tests.
4. Run `npm run lint && npm test && npm run build`.
5. Open a pull request describing the user problem, the change and how you verified it. Include screenshots for UI work.

Please keep commits focused, do not commit `.env` files, tokens or real student data, and follow the existing TypeScript and design-system patterns. By contributing you agree that your work is licensed under GPL-3.0-only.

## Contributors

| Contributor | Focus |
|---|---|
| [Anne Ruthvik](https://github.com/Ruthvik-Anne) | Backend foundation, OIDC, rentals, audit chain, container hardening |
| [tejo123-HUB](https://github.com/tejo123-HUB) | Integration merges, QR passes, delivery handover, campus checkout |
| [mendumohanpramodh-debug](https://github.com/mendumohanpramodh-debug) | UX overhaul, self-hosted artwork, motion system, security hardening, README |
| [Vishnu-Vardhan-debug](https://github.com/Vishnu-Vardhan-debug) | Next.js web app foundation |

## Licence

KART is released under the **GNU General Public License v3.0 only** (`GPL-3.0-only`). The full text is in [`LICENSE`](LICENSE).

```text
Copyright (C) 2026 KART contributors

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, version 3. This program is distributed WITHOUT ANY WARRANTY;
without even the implied warranty of MERCHANTABILITY or FITNESS FOR A
PARTICULAR PURPOSE. See the GNU General Public License for more details.
```

Because GPL-3.0 is copyleft, distributing a modified version requires making the corresponding source available under the same licence.

### Third-party software

**Web runtime**

| Package | Version | Licence | Used for |
|---|---|---|---|
| [next](https://nextjs.org) | 16.4.6 | MIT | App Router, SSR, API routes |
| [react](https://react.dev) / [react-dom](https://react.dev) | 19.3.0 | MIT | UI runtime |
| [motion](https://motion.dev) | 14.14.0 | MIT | Page, list and dialog animation |
| [pg](https://node-postgres.com) | 8.23.1 | MIT | PostgreSQL client |
| [bcryptjs](https://github.com/dcodeIO/bcrypt.js) | 3.0.3 | BSD-3-Clause | Password hashing fallback |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 2.0.4 | MIT | Pickup and ticket QR passes |

**Web tooling**

| Package | Version | Licence | Used for |
|---|---|---|---|
| [typescript](https://www.typescriptlang.org) | 5.9.3 | Apache-2.0 | Type checking |
| [tailwindcss](https://tailwindcss.com) / `@tailwindcss/postcss` | 4.3.3 | MIT | Styling |
| [vitest](https://vitest.dev) | 5.0.3 | MIT | Unit and integration tests |
| [puppeteer-core](https://pptr.dev) | 25.13.0 | Apache-2.0 | Browser test suites |
| [tsx](https://github.com/privatenumber/tsx) | 4.23.15 | MIT | Database scripts |
| [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped), [@types/react](https://github.com/DefinitelyTyped/DefinitelyTyped), [@types/react-dom](https://github.com/DefinitelyTyped/DefinitelyTyped), [@types/pg](https://github.com/DefinitelyTyped/DefinitelyTyped) | 24.x / 19.x | MIT | Type definitions |

**FastAPI connected stack (`backend/`)**

| Package | Licence | Used for |
|---|---|---|
| [FastAPI](https://fastapi.tiangolo.com) | MIT | HTTP API |
| [Uvicorn](https://www.uvicorn.org) | BSD-3-Clause | ASGI server |
| [Pydantic](https://docs.pydantic.dev) | MIT | Request/response models |
| [HTTPX](https://www.python-httpx.org) | BSD-3-Clause | OIDC and outbound HTTP |
| [PyJWT](https://pyjwt.readthedocs.io) | MIT | Signed session tokens |

Full dependency licences are also available in each installed package under `node_modules/*/LICENSE` after `npm install`.

### Fonts

| Font | Licence | Used for |
|---|---|---|
| [DM Sans](https://fonts.google.com/specimen/DM+Sans) | SIL Open Font License 1.1 | Body text |
| [Outfit](https://fonts.google.com/specimen/Outfit) | SIL Open Font License 1.1 | Display headings |

Fonts are downloaded at build time by `next/font` and served from the app, not from Google at runtime.

### Photography and artwork

| Asset | Source | Licence / terms |
|---|---|---|
| Food, campus, event and product photos (`web/public/img/`) | Unsplash; two from Wikimedia Commons | [Unsplash License](https://unsplash.com/license); CC BY-SA 4.0 / 3.0 with attribution |
| UI icons (`web/public/icons/`) | [Icons8](https://icons8.com) Fluent (Windows 11 Color) | Icons8 Free Licence, attribution link required |
| 3D illustrations (`web/public/art/`) | [Icons8](https://icons8.com) 3D Fluency | Icons8 Free Licence, attribution link required |
| College logo and campus photo (`web/public/college/`) | Project-supplied institutional assets | Used with permission for this prototype |

The per-file photo table, original authors and source URLs are in [`web/public/img/CREDITS.md`](web/public/img/CREDITS.md). Icons and illustrations are self-hosted; the app makes no Icons8 request at runtime.

If you believe an asset is misattributed, open an issue and it will be corrected or removed.

## Acknowledgements

- The KART team and every contributor listed above.
- [Icons8](https://icons8.com) for the Fluent icon set and 3D Fluency illustrations.
- [Unsplash](https://unsplash.com) photographers and Wikimedia Commons contributors for the campus imagery.
- [Next.js](https://nextjs.org), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com), [Motion](https://motion.dev) and the open-source community.
- Campus staff and students whose workflows shaped the product.

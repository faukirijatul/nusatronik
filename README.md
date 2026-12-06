# Nusatronik — Project Documentation

Documentation for building **Nusatronik**, an online electronics store (e-commerce) for the Indonesian market, with a visual style based on the reference homepage (dark navy hero with blue accents, round category icons, product cards, flash offer block, newsletter, multi-column footer).

> "Nusatronik" is a working name. Replace the name, logo, and domain before launch, and make sure it does not conflict with a trademark registered with DJKI (Indonesia's IP office).

This project is developed by one person, Fauki Rijatul H.

## Documents

| Document | Contents | Primary audience |
|---|---|---|
| [PRD.md](./docs/PRD.md) | Product goals, personas, full feature list, user flows, acceptance criteria, release priorities | Product, stakeholders, team |
| [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) | Colors, typography, spacing, components, UI patterns, accessibility, IDR formatting | Designers, frontend |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) | System architecture, tech stack, infrastructure, non-functional requirements, repository layout | Engineering, DevOps |
| [DATABASE.md](./docs/DATABASE.md) | Data schema, entities, relations, indexes, stock and order consistency rules | Backend, data |
| [API.md](./docs/API.md) | REST API contract, authentication, response format, endpoint list | Frontend, backend, partners, mobile |
| [INTEGRATIONS_ID.md](./docs/INTEGRATIONS_ID.md) | Payments, couriers, notifications, taxes, and Indonesian regulations | Backend, finance, legal |
| [ROADMAP.md](./ROADMAP.md) | Phases, milestones, solo development plan, and Definition of Done | Owner, product |

## Recommended Reading Order

1. PRD.md to understand what is being built and for whom.
2. ARCHITECTURE.md to understand how the system is organized.
3. DATABASE.md and API.md as the technical contracts.
4. INTEGRATIONS_ID.md before connecting payments and couriers, since partner onboarding can take weeks.
5. DESIGN_SYSTEM.md when building UI components.
6. ROADMAP.md for sprint planning.

## Repository Layout

```
nusatronik/
├── backend/               # NestJS modular monolith, plus workers (search, media, import, realtime)
├── frontend-storefront/   # Next.js, customer-facing store
├── frontend-admin/        # Next.js, internal admin panel
├── mobile/                # (later) mobile app
├── shared/                # design tokens, types, Zod schemas, IDR money utilities
├── infra/                 # Terraform and deployment configuration
└── docs/                  # this documentation and ADRs
```

## Getting Started

Requires Node.js 24 (see `.nvmrc`) and pnpm 11.

```bash
pnpm install   # install all workspace packages
pnpm build     # run build in every package that defines it
pnpm lint      # ESLint in every package that defines it
pnpm test      # tests in every package that defines it
pnpm format    # Prettier, writes changes
pnpm format:check  # Prettier, fails if any file is unformatted
```

Lint and Prettier share the root `eslint.config.mjs`, `.prettierrc.json`, and `.prettierignore`. Markdown files are not formatted by Prettier.

### Environments

Each environment has its own Render services and its own Google OAuth client. Production is not created yet.

| Environment | Service | Hostname |
| --- | --- | --- |
| staging | Backend API | `https://nusatronik-api.fauki.com` |
| staging | Storefront | `https://nusatronik.fauki.com` |
| staging | Admin | `https://nusatronik-admin.onrender.com` |
| dev | Backend API | `https://nusatronik-backend-dev.onrender.com` |
| dev | Storefront | `https://nusatronik-dev.onrender.com` |
| dev | Admin | `https://nusatronik-admin-dev.onrender.com` |

- Only `nusatronik.fauki.com` and `nusatronik-api.fauki.com` use custom domains. Render's free tier allows 2 custom domains. The rest use the default `onrender.com` hostname.
- Each backend's `CORS_ORIGINS` must list the storefront and admin origins for its environment.

### Frontend apps

- `frontend-storefront/` runs the customer store.
- `frontend-admin/` runs the internal admin panel.
- Both are skeletons for now. They do not call the API yet.

```bash
pnpm --filter @nusatronik/frontend-storefront dev   # http://localhost:3000
pnpm --filter @nusatronik/frontend-admin dev -- -p 3001   # http://localhost:3001
```

### Backend environment

Copy the example file and fill in the values. Never commit `.env`.

```bash
cp backend/.env.example backend/.env
```

- `SENTRY_DSN` is optional. Leave it empty to disable Sentry locally. Get the DSN from Sentry under Settings → Projects → (project) → Client Keys (DSN).
- The backend loads this file with the `dotenv` package at startup.
- To run the backend in watch mode (rebuilds on change and restarts):

```bash
pnpm --filter backend dev
```

- To run the built backend:

```bash
pnpm --filter backend build
pnpm --filter backend start
```

In Render, set the same variables in the service's Environment tab instead of using a `.env` file.

### Backend API docs and tests

- Swagger UI runs at `http://localhost:3000/docs` while the backend is running. The OpenAPI JSON is at `/docs-json`.
- To call protected endpoints from Swagger UI:
  1. Call `POST /auth/otp/request` with your email, then `POST /auth/otp/verify` with `otp_id` and the 6-digit code.
  2. Copy `access_token` from the response body.
  3. Click **Authorize**, paste the token into the `bearer` field (without the `Bearer ` prefix), then click **Authorize** again.
  The token is kept after a page reload. The `refresh_token` cookie is set by the browser and needs no manual input.
- `/metrics` is hidden from Swagger because it is for Prometheus, not for API consumers.
- Run the backend tests with Jest:

```bash
pnpm --filter backend test
```

- Test files live in `backend/test/` and end with `-spec.ts`. They are not part of the `tsc` build.
- Jest uses `@swc/jest` because `ts-jest` does not support TypeScript 7.

## Conventions

- Branching and pull request flow: see [docs/BRANCHING.md](./docs/BRANCHING.md).
- Document language: English. User-facing UI copy is in Bahasa Indonesia, and examples in the docs show the Indonesian text where relevant.
- Currency: Indonesian Rupiah (IDR), no decimals, dot as thousands separator: `Rp 249.999`.
- System time zone: `Asia/Jakarta` (WIB, UTC+7). Users in eastern Indonesia (WITA/WIT) should see their local time.
- Feature priorities: **P0** required for the first release, **P1** within 3 months, **P2** after stabilization.
- All numbers in these documents are initial assumptions and must be validated with real data after soft launch.

## Scope Summary

- Electronics catalog with variants, filters, and search.
- Cart, checkout, and local payments (QRIS, e-wallets, virtual accounts, credit cards, PayLater, COD).
- Shipping through JNE, J&T, SiCepat, AnterAja, and instant couriers, with tracking.
- User accounts, addresses, wishlist, order history, and verified reviews.
- Promotions: flash sales, vouchers, and referral codes.
- Admin panel and seller panel (multi-vendor marketplace, later phase).
- Customer service: returns, warranty, chat, and FAQ.
- Compliance: PDP Law, ITE Law, PSE registration with Komdigi, 11% VAT (PPN), e-invoicing.

# System Architecture — Nusatronik

Version: 1.1 · Status: Draft

## 1. Purpose

Describes how the Nusatronik system is organized: components, technology, data flows, infrastructure, and non-functional requirements. Used by engineering and DevOps when designing, building, and operating the system.

## 2. Overview

Nusatronik starts as a **modular monolith** with clear module boundaries, so it can later be split into separate services (microservices) as traffic and teams grow. This approach is chosen because:

- The initial team is one developer plus external partners (see ROADMAP.md section 6), so operating microservices would be too heavy.
- Orders, stock, and payments need strong consistency, which is easier to guarantee within one database.
- Module boundaries are kept strict so future splitting does not require a major rewrite.

Exception: search indexing, import jobs, notifications, and reconciliation run through a BullMQ-backed queue. In `dev` and `staging`, the API process may run the job runner in-process; before public release those jobs move to a dedicated worker process. Interactive media uploads are processed in the API, while bulk media work uses the same queue.

## 3. High-Level Diagram

```
                       ┌──────────────────────┐
  Customers (Web/PWA) ─┤  CDN + WAF           │
  Admin / Sellers ─────┤  (Cloudflare)        │
                       └──────────┬───────────┘
                                  │
                       ┌──────────▼───────────┐
                       │  frontend-storefront │   Next.js (SSR/ISR)
                       │  frontend-admin      │   Next.js
                       └──────────┬───────────┘
                                  │ HTTPS / JSON
                       ┌──────────▼───────────┐
                       │  API Gateway         │   Rate limit, auth, routing
                       └──────────┬───────────┘
          ┌───────────────┬───────┴───────┬────────────────┐
          │               │               │                │
  ┌───────▼──────┐ ┌──────▼──────┐ ┌──────▼──────┐ ┌───────▼───────┐
  │ Core API     │ │ Search      │ │ Media       │ │ Realtime      │
  │ (modular     │ │ (Meilisearch│ │ (upload &   │ │ (WebSocket:   │
  │  monolith)   │ │  / OpenSearch│ │  resize)    │ │  chat, stock) │
  └───────┬──────┘ └──────┬──────┘ └──────┬──────┘ └───────┬───────┘
          │               │               │                │
          └───────────────┴───────┬───────┴────────────────┘
                                  │
     ┌────────────────┬───────────┼───────────┬──────────────────┐
     │                │           │           │                  │
┌────▼─────┐   ┌──────▼─────┐ ┌───▼────┐ ┌────▼──────┐   ┌───────▼──────┐
│PostgreSQL│   │ Redis      │ │ Queue  │ │ Object    │   │ Worker       │
│(primary) │   │ cache,     │ │ (BullMQ│ │ Storage   │   │ (search,     │
│          │   │ sessions,  │ │ / SQS) │ │ (R2 / S3) │   │ import,      │
│          │   │ stock lock │ │        │ │           │   │ media,       │
│          │   │            │ │        │ │           │   │ notifications│
└──────────┘   └────────────┘ └────────┘ └───────────┘   └──────────────┘
                                  │
          ┌───────────────────────┼───────────────────────┐
          │                       │                       │
   Payment Gateway         Couriers & Logistics      Notifications
   (Midtrans / Xendit /    (JNE, J&T, SiCepat,       (WhatsApp Business API,
    DOKU, Faspay)           AnterAja, Ninja,          Email SMTP/SES,
                            GoSend, GrabExpress)      SMS OTP)
```

The diagram shows the target logical topology. In `dev` and `staging`, the queue runner may run inside the API process; production uses the dedicated worker.

## 4. Tech Stack

| Layer | Primary choice | Alternative | Reason |
|---|---|---|---|
| Frontend | Next.js (App Router), TypeScript, React | Nuxt | Large ecosystem, SSR for product SEO, ISR for catalog pages. |
| Styling | Tailwind CSS using CSS variables from DESIGN_SYSTEM.md | CSS Modules | Consistent tokens and fast development. |
| Client state | Zustand (cart, UI), TanStack Query (server data) | Redux Toolkit | Lightweight and suited to frequently refetched data. |
| Forms | React Hook Form + Zod | Formik | Same type validation on client and server. |
| Backend | Node.js (NestJS) with TypeScript | Go | One language across the stack and strong modularity. |
| Database | PostgreSQL 16 | MySQL | Strong transactions, JSONB for product attributes, partitioning support. |
| ORM | Prisma | Drizzle | Clear migrations and strong types. |
| Cache and locks | Redis | Memcached | Catalog cache, sessions, distributed stock locks. |
| Search | Meilisearch (release 1), OpenSearch (at larger scale) | Algolia (free tier, used for the demo) | Typo-tolerant search, filters, and synonyms at reasonable cost. |
| Queues | BullMQ on Redis | Amazon SQS | Retries, delayed jobs, and priorities. |
| File storage | Cloudflare R2 (S3-compatible) for `dev` and `staging`; production region pending ADR-005 and legal review | AWS S3 or Alibaba Cloud Jakarta | S3-compatible API keeps the app portable; Jakarta residency is required for production personal data. |
| Image processing | `sharp` in the media module, WebP variants at 400/800/1600 px | Cloudflare Images | No per-transform vendor fee at the early stage; output is served through the CDN. |
| CDN | Cloudflare | AWS CloudFront | Edge locations in Jakarta and Surabaya, WAF, DDoS protection. |
| Realtime | Socket.IO (CS chat, stock updates) | SSE | Good fallback support. |
| Authentication | Short-lived JWT access token (15 min) + rotating refresh token | Session cookie | Works for web and future mobile apps. |
| Observability | OpenTelemetry, Grafana, Loki, Prometheus, Sentry | Datadog | Controlled cost and vendor neutrality. |
| CI/CD | GitHub Actions | GitLab CI | Easy repository integration. |
| Containers | Docker, managed Kubernetes, or Docker Compose in the early stage | Nomad | Scalability and portability. |
| Infrastructure as code | Terraform | Pulumi | Industry standard with broad module availability. |
| Mobile (phase 3) | React Native, or PWA first | Flutter | Shares logic with web. |

## 5. Location and Infrastructure

### 5.1 Regions

- **Primary:** Jakarta (ap-southeast-3 on AWS, or equivalent with a local provider). Chosen for low latency and compliance.
- **Backup:** Singapore or Surabaya for disaster recovery. Asynchronous database replication with RPO target of 15 minutes and RTO target of 1 hour.
- **Edge:** CDN across Indonesia, including Surabaya, Makassar, Medan, and Denpasar.

Compliance note: personal data of Indonesian residents must be handled according to the PDP Law and sector regulations. Any decision to store data outside Indonesia must be approved by legal and recorded (see INTEGRATIONS_ID.md section 8).

### 5.2 Environments

| Environment | Purpose | Data | Access |
|---|---|---|---|
| `local` | Development on each machine | Dummy data | Developers |
| `dev` | Daily integration | Dummy data | Engineering team |
| `staging` | Acceptance testing and load testing | Anonymized copy of data | QA and product |
| `production` | Live service | Real data | Restricted, audited |

Promotion pipeline: `local` → `dev` → `staging` → `production`. No direct changes to production.

### 5.3 Production Topology (Initial)

- 2 minimum Core API instances (multi-AZ), auto-scaling up to 8 instances.
- 1 search instance with a replica.
- Primary PostgreSQL with 1 read replica and point-in-time backup.
- Redis cluster with 3 nodes.
- 2 minimum worker instances.
- Load balancer with health checks and sticky sessions only for WebSocket.

### 5.4 Flash Sale Strategy

Flash sales are the heaviest load condition. Strategy:

1. **Warm-up:** cache the catalog and prices for flash sale products 30 minutes before start.
2. **Virtual waiting room:** when traffic exceeds capacity, new users are placed in a queue page with an estimated wait time. Access tokens are issued in sequence.
3. **Rate limits per IP and per account** on checkout and purchase endpoints.
4. **Stock reservation in Redis** using atomic operations, then written to PostgreSQL asynchronously with consistency guarantees (see DATABASE.md section 21).
5. **Auto-scaling** configured with a schedule for the flash sale start time.
6. **Degraded mode:** if search or recommendations are slow, pages still render with available data without waiting for those services.
7. **Circuit breakers** on payment and courier integrations.

## 6. Core API Modules

The Core API is divided into modules with clear boundaries. Each module has its own services, repositories, and data schema. Modules communicate through internal interfaces or an internal event bus, not by accessing other modules' tables directly.

| Module | Responsibility | Main tables (see DATABASE.md) |
|---|---|---|
| `identity` | Registration, login, OTP, sessions, roles, and permissions. | users, sessions, roles, otp_codes |
| `catalog` | Products, variants, SKUs, categories, attributes, and images. | products, variants, categories, product_images |
| `media` | Upload validation, image variants, media usage tracking, CDN delivery, and orphan cleanup. | media_assets, media_variants, media_usages |
| `import` | CSV/XLSX job orchestration, validation, error reports, and retry-safe commits for catalog and stock loads. | import_jobs, import_job_errors |
| `inventory` | Stock per warehouse, reservations, adjustments, and history. | warehouses, stock_levels, stock_movements, stock_reservations |
| `cart` | Guest and user carts, price and stock validation. | carts, cart_items |
| `checkout` | Order creation, total calculation, idempotency. | orders, order_items, order_addresses |
| `payment` | Payment sessions, webhooks, refunds, reconciliation. | payments, payment_events, refunds |
| `shipping` | Rates, courier selection, tracking numbers, shipment status. | shipments, shipment_events, shipping_rates |
| `promo` | Flash sales, vouchers, referrals, and stacking rules. | promotions, vouchers, voucher_redemptions |
| `review` | Reviews, ratings, moderation, and replies. | reviews, review_media, review_reports |
| `support` | Tickets, chat, returns, and warranty claims. | tickets, ticket_messages, returns, warranty_claims |
| `notification` | Templates, send queue, and preferences. | notifications, notification_preferences |
| `content` | Banners, static pages, FAQs, and homepage configuration. | banners, pages, faqs, home_sections |
| `audit` | Activity logs and sensitive changes. | audit_logs |
| `reporting` | Sales aggregation and dashboards. | Materialized views and data marts |
| `privacy` | PDP requests, data export, account deletion, consents. | data_requests, consents |

## 7. Main Data Flows

### 7.1 Checkout and Payment

```
1. Client → POST /checkout/sessions          (cart_id, address, courier, method)
2. checkout: validate cart + prices + shipping
3. inventory: reserve stock (Redis lock, TTL 15 minutes)
4. checkout: create order with status = PENDING_PAYMENT, store idempotency_key
5. payment: create transaction at gateway, store payment_id
6. Client ← payment instructions (QRIS, VA, e-wallet)
7. Gateway → POST /webhooks/payment          (signature verified)
8. payment: record payment_event, ensure idempotency
9. order: status = PAID, reservation converted into stock deduction
10. Queue: jobs "send_order_confirmation", "create_shipment"
11. notification: send WhatsApp and email
```

If step 8 does not happen within the time limit:
- Job `expire_pending_orders` runs every minute.
- Orders change to EXPIRED and reservations are released.
- If a webhook arrives after EXPIRED, the system attempts to re-reserve. If that fails, an automatic refund runs.

### 7.2 Shipment Tracking

- The courier sends status changes through a webhook, or the system polls every 30 minutes for couriers without webhooks.
- Statuses are normalized to internal enums (see PRD section 6.8).
- Each change is stored in `shipment_events` and triggers a notification when relevant.

### 7.3 Stock Synchronization

- Physical stock in warehouses is updated through CSV import or integration with the warehouse system.
- Adjustments are recorded in `stock_movements` with a type (inbound, outbound, adjustment, reservation, release).
- Stock shown in the catalog is `available = on_hand - reserved`, calculated and cached with a 30-second TTL.

### 7.4 Search

- Each product change triggers a `product.updated` event.
- A worker reindexes the document in Meilisearch asynchronously (target latency under 10 seconds).
- Search uses Indonesian and English synonyms in Phase 2 (PRD CAT-06 and CAT-07). Release 1 supports typo tolerance and autocomplete.

### 7.5 Media Upload and Catalog Import

```
1. Admin UI or CLI → POST /admin/v1/media or direct-to-R2 batch upload
2. media: validate MIME/magic bytes, size, and dimensions; strip EXIF
3. media: generate WebP variants (400/800/1600), store objects in R2, write media_assets/media_variants
4. Admin UI or CLI → POST /admin/v1/imports/products (CSV/XLSX + media manifest)
5. import: create import_job, store the source file in R2, enqueue validation
6. import: dry-run validates rows, resolves media_key values, writes import_job_errors
7. Admin reviews the error report, then runs commit mode
8. import: applies valid rows through catalog/inventory services, attaches media, writes audit events
9. Admin downloads the final error report; source and report expire after 30 days
```

- Import is idempotent by `product_slug` and `sku`. Partial success is the default; `atomic=true` rolls back the whole job.
- Bulk catalog loads are split into jobs of at most 5,000 rows and 10 MB per file.
- Product images reference `media_id`; external `https` URLs are an import fallback only.

## 8. Security

### 8.1 Authentication and Authorization

- Login with email OTP and Google Sign-In.
- Passwords stored with Argon2id.
- JWT access tokens last 15 minutes. Refresh tokens are stored in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie and rotated on every use.
- Refresh token reuse detection: all sessions for that device family are revoked.
- Role-based access control (RBAC) with granular permissions for the admin panel (see PRD ADM-09).

### 8.2 Application Protection

- OWASP Top 10 as baseline. SAST, DAST, and dependency scanning in CI.
- Input validation at every service boundary with strict Zod schemas or DTOs.
- CSRF protection for cookie-based endpoints.
- Content Security Policy and security headers (HSTS, X-Content-Type-Options, Referrer-Policy).
- CAPTCHA (Cloudflare Turnstile) on login, signup, guest checkout, and review forms.
- Rate limits: login 5 per minute per IP, OTP 3 per 10 minutes per number, checkout 10 per minute per account.
- Media uploads enforce MIME and magic-byte checks, size and dimension limits, EXIF stripping, and per-user rate limits. Customer uploads are presigned and scoped to a profile, review, or return.
- Object storage allows public read through the CDN only. The application writes with a least-privilege token; bucket listing and public write are disabled.
- Product image and import endpoints require `product.write`, `media.write`, or a stricter admin permission. Every upload, delete, and import commit is audited.

### 8.3 Data

- TLS 1.2 or newer for all transmissions.
- Encryption at rest for databases, backups, and object storage.
- Sensitive fields (national ID/NIK, NPWP, refund bank account numbers) encrypted at the application level with keys managed by KMS.
- Card data is never stored in Nusatronik systems. Card payments happen on the gateway's page (PCI DSS SAQ A).
- Personal data is masked in logs and in the admin panel.

### 8.4 Operational Security

- Production access uses SSO with mandatory MFA.
- Least-privilege principle for all service accounts.
- Secrets managed in a secret manager, never in the repository.
- Access review every quarter.
- Third-party penetration test before release and every 6 months.
- Written incident response plan with contacts and notification steps to the regulator within the time limit required by the PDP Law.

## 9. Observability

| Type | Example | Tools |
|---|---|---|
| Technical metrics | p95 latency, error rate, CPU usage, queue depth | Prometheus, Grafana |
| Business metrics | Orders per minute, conversion, payment failures per bank | Grafana with data mart |
| Logs | Structured application logs with `request_id` and `order_id` | Loki |
| Traces | Traces from gateway to database | OpenTelemetry, Tempo |
| Errors | Exceptions with user context (no personal data) | Sentry |
| Uptime | Checks from multiple locations in Indonesia | Uptime monitor |

Key alerts:
- Payment success rate drops below 95% within 10 minutes.
- Checkout p95 latency above 2 seconds for 5 minutes.
- Payment webhooks delayed more than 5 minutes.
- Negative stock detected (must always be zero or more).
- Job queue exceeds its threshold.
- Media upload or processing failure rate rises above 2% in 10 minutes.
- Import jobs fail or remain queued above their threshold.
- TLS certificate expires within 14 days.

Dashboards: system health overview, daily business dashboard, and real-time flash sale dashboard.

## 10. Reliability and Recovery

- **Database backups:** daily snapshots, WAL archiving for 7-day point-in-time recovery, and 30-day backup retention.
- **Restore testing:** monthly in staging, results recorded.
- **Idempotency:** all state-changing endpoints accept an `Idempotency-Key` header. Webhooks are processed with a unique key per event.
- **Retries:** external jobs (couriers, notifications) use exponential backoff with a maximum of 5 attempts. After that, they go to a dead-letter queue.
- **Graceful degradation:** see section 5.4.
- **Deployment:** blue-green or canary, with automatic rollback if error rate rises above the threshold.
- **Database migrations:** expand-and-contract pattern so reads and writes are not blocked.

## 11. Non-Functional Requirements

| Attribute | Target |
|---|---|
| Availability | 99.9% per month for storefront and checkout. |
| Read API latency (p95) | < 300 ms |
| Checkout write API latency (p95) | < 800 ms |
| Page latency (mobile LCP) | < 2.5 seconds |
| Capacity | 5,000 concurrent sessions during flash sales, 500 orders per minute. |
| RPO | 15 minutes |
| RTO | 1 hour |
| Log retention | 90 days (application logs), 1 year (audit) |

## 12. Testing

- **Unit tests:** at least 70% coverage for domain logic (price calculation, promotions, stock).
- **Integration tests:** with real database and Redis through containers.
- **Contract tests:** for each third-party integration, with mocks updated from official documentation.
- **E2E tests:** Playwright for the main purchase flow on Chrome, Safari, and mobile devices.
- **Load tests:** k6 for flash sale scenarios, run in staging before each major event.
- **Security tests:** SAST, DAST, dependency scanning, and periodic penetration tests.
- **Accessibility tests:** axe-core in CI and manual testing with screen readers.
- **Payment sandbox:** all scenarios (success, failure, expiry, late webhook, duplicate webhook) tested in each gateway's sandbox.
- **Media tests:** upload validation, variant generation, usage blocking, orphan cleanup, and CDN URL rewrite.
- **Import tests:** template fixtures for CSV and XLSX, dry-run errors, partial success, atomic rollback, idempotent reruns, and report generation.

## 13. Repository Structure

The repository is split into the application, shared, infrastructure, and documentation folders:

```
nusatronik/
├── backend/                 # NestJS modular monolith + workers
│   ├── src/
│   │   ├── modules/         # identity, catalog, media, import, inventory, cart, checkout, payment,
│   │   │                    # shipping, promo, review, support, notification,
│   │   │                    # content, audit, reporting, privacy
│   │   ├── integrations/    # payment, courier, WhatsApp, email, SMS adapters
│   │   ├── workers/         # search-indexer, import, media, notification, reconciliation jobs
│   │   └── realtime/        # WebSocket gateway
│   ├── prisma/              # schema.prisma, migrations, seeds
│   └── test/
├── frontend-storefront/     # Next.js customer-facing store
│   ├── app/
│   ├── components/          # storefront-specific components
│   └── e2e/                 # Playwright tests
├── frontend-admin/          # Next.js internal admin panel
│   ├── app/
│   ├── components/          # admin-specific components (tables, forms)
│   └── e2e/
├── mobile/                  # (later) mobile app; not created yet
├── shared/                  # used by backend and both frontends
│   ├── ui/                  # components from DESIGN_SYSTEM.md
│   ├── tokens/              # design tokens (JSON → CSS variables)
│   ├── types/               # shared types and Zod schemas (from API.md)
│   ├── money/               # IDR formatting and money calculations
│   ├── brand/               # logo SVG files (full, icon, dark)
│   └── config/              # ESLint, TypeScript, Tailwind presets
├── infra/
│   ├── terraform/           # cloud resources
│   ├── k8s/                 # deployment manifests
│   └── docker/              # Dockerfiles and compose for local development
├── docs/                    # this documentation and ADRs
│   └── adr/                 # architecture decision records
└── .github/workflows/       # CI/CD pipelines
```

Rules for the structure:
- `backend/` does not import from `frontend-*/`. Frontends do not import from `backend/`. Both communicate through the API contract (API.md) and types in `shared/`.
- `shared/` contains no business logic that depends on one application. Business rules stay in `backend/`.
- Changes to `shared/types` that affect the API must update API.md in the same pull request.
- Each folder has its own `README.md` with the setup steps.

Money rule: all monetary values are stored as integers in Rupiah (BIGINT). Floating-point types are not used for money. Tax and discount rounding follow the rules defined in `shared/money`.

## 14. Initial Architecture Decision Records (ADR)

| ID | Decision | Status |
|---|---|---|
| ADR-001 | Modular monolith in the early stage, not microservices. | Approved |
| ADR-002 | PostgreSQL as the source of truth for transactions. | Approved |
| ADR-003 | Stock reservation in Redis, reconciled to PostgreSQL. | Approved |
| ADR-004 | Money stored as integer Rupiah. | Approved |
| ADR-005 | Customer data stored in the Jakarta region. | Approved, requires legal confirmation |
| ADR-006 | Meilisearch for release 1 search. | Approved, to be reviewed after 6 months |
| ADR-007 | Midtrans as primary payment gateway, Xendit as backup. | Under evaluation |
| ADR-008 | Monorepo split into backend, frontend-storefront, frontend-admin, mobile, shared, infra, and docs. | Approved |
| ADR-009 | Cloudflare R2 with an S3-compatible adapter for `dev` and `staging`; production region decided with legal. | Approved for development |
| ADR-010 | Media pipeline uses R2 plus `sharp` WebP variants; Cloudflare Images is the alternative if transform volume justifies it. | Approved |
| ADR-011 | Job runner starts in-process in `dev` and `staging` and moves to a dedicated worker before public release. | Approved |

Each new decision is recorded in `docs/adr/` using this format: context, decision, alternatives, and consequences.

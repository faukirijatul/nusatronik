# Roadmap and Execution Plan — Nusatronik

Version: 1.1 · Estimated: 6 weeks foundation, 4 weeks platform prerequisites, 35-38 weeks to public release, then 12-16 weeks of growth. Ongoing after that.

Time estimates are indicative and assume one developer (section 6). The final schedule is set after payment gateway and courier contracts are signed, since these often sit on the critical path.

## 1. Phases

| Phase | Name | Duration | Main goal |
|---|---|---|---|
| 0 | Foundation | 6 weeks | Repositories, base infrastructure, design, and third-party contracts. |
| 0.5 | Platform prerequisites | 4 weeks | Media/CDN, admin access, import contract, and search infrastructure. |
| 1 | Release 1 (complete MVP) | 35-38 weeks | Full online store for consumers, with all P0 features. |
| 2 | Growth | 12-16 weeks | P1 features: comparison, recommendations, basic loyalty, conversion optimization. |
| 3 | Platform | 12+ weeks | Seller marketplace, native mobile apps, full loyalty program. |

Each phase ends with a **gate** that must be passed before the next phase starts (see section 5).

## 2. Phase 0 — Foundation (6 weeks)

### Product and Design Preparation
- Finalize the PRD and open decisions (PRD section 11).
- High-fidelity designs for homepage, catalog, product, cart, checkout, account, and admin, based on DESIGN_SYSTEM.md.
- Usability testing with 8 to 10 prospective users from personas P1–P4.
- Initial catalog list: 150 to 300 SKUs for release 1.
- Define photo and data standards for the initial catalog: at least four images per product, minimum 1200 px on the long edge, JPEG/PNG/WebP, and SKU-based filenames for bulk import.
- Define the admin role matrix and staff account provisioning flow (PRD ADM-09).

### Contracts and Legal
- Start onboarding with payment gateways (Midtrans, with Xendit as backup).
- Start onboarding with couriers: JNE, J&T, SiCepat, AnterAja, and instant couriers.
- Start PSE registration with Komdigi, NIB, and WhatsApp Business verification.
- Prepare privacy policy, terms and conditions, and return policy (first drafts).
- Select a tax consultant and confirm VAT treatment.
- Draft transactional WhatsApp templates early so approval is not on the critical path.

### Infrastructure
- [x] Monorepo with pnpm workspaces (`backend`, `frontend-storefront`, `frontend-admin`, `shared`, `infra`, `docs`).
- [x] CI pipeline with GitHub Actions (install, lint, build, test).
- [x] CD and `dev` and `staging` environments. Pushes to `dev` and `staging` deploy the backend to Render. Both health endpoints return 200.
- [x] Terraform for databases, Redis, object storage, and service hosting. Covers the free-tier stack for `dev` and `staging` in `infra/terraform`: Neon Postgres, Upstash Redis, Cloudflare R2 buckets, and Render services for backend, storefront, and admin. CDN and DNS come from Cloudflare. R2 access keys, CORS, the public asset domain, and the queue/worker runtime are completed in Phase 0.5. Applied for `dev` and `staging`.
- [x] Basic observability: logs, metrics, and Sentry. Structured JSON logs with `nestjs-pino`, Prometheus metrics at `/metrics`, and Sentry error reporting that is enabled when `SENTRY_DSN` is set.
- [x] Domain setup, TLS certificates, and email (SPF, DKIM, DMARC). Staging is treated as production for now. `nusatronik.fauki.com` and `nusatronik-api.fauki.com` serve valid TLS certificates from Render. Sender `mail.fauki.com` has SPF and DKIM (`resend._domainkey`) records through Resend, and `_dmarc.fauki.com` has a DMARC record with `p=none`. Move DMARC to `quarantine` or `reject` later.

### Application Foundation
- [x] Core API skeleton with `identity`, `catalog`, and `inventory` modules, registered in `backend/src/modules`.
- [x] Swagger UI for the backend API, generated from code with `@nestjs/swagger` in `backend/src/docs/swagger.ts`. The UI is served at `/docs` and the OpenAPI JSON at `/docs-json`. `/metrics` is hidden from the spec because it is for Prometheus, not for API consumers, and an e2e test asserts that `/docs` returns 200 (PR #43).
  - Every step below that touches the API updates the spec in the same pull request: annotate controllers, endpoints, DTOs, auth requirements, and error responses with `@ApiTags`, `@ApiOperation`, and `@ApiProperty`, so `/docs` never drifts from the code.
- [x] Initial database migrations (DATABASE.md) and master data seeds (regions, couriers, roles).
- [x] Base UI component library (Button, Input, Card, Badge) per DESIGN_SYSTEM.md, located in `shared/ui`.
- [x] OTP authentication and Google Sign-In. The `/auth` endpoints are annotated with `@ApiTags`, so they show up in Swagger at `/docs`.
  - Progress (Dec 2026): backend done. Email OTP is sent through Resend (`mail.fauki.com`), replacing SMTP, which was blocked on the dev network (PR #68, merged to `dev`). Verified locally: Resend OTP send and verify, and Google Sign-In. Verified on staging (`https://nusatronik-api.fauki.com`): health check, OTP request and verify, refresh cookie, and Google Sign-In (`POST /auth/google` returns 201). Staging needed `JWT_PRIVATE_KEY` set as one line with `\n` escapes and no surrounding quotes, and the key was rotated after it was exposed in chat.

**Gate 0:** staging environment running, customer login working, and payment gateway contract signed.

## 3. Phase 0.5 — Platform Prerequisites (4 weeks)

This phase builds the shared foundations that import, storefront, reviews, and support all depend on. It ends before catalog import starts.

### Media and Storage
- Add `media_assets`, `media_variants`, and `media_usages` (DATABASE.md section 5.9). `product_images`, `review_media`, and `users` gain a nullable `media_id` (avatar_media_id for users).
- Configure Cloudflare R2 for the app: access keys, bucket CORS, and a public asset domain/CDN with immutable caching. The Terraform buckets already exist; the credentials and delivery path do not.
- Add the `media` module: upload validation (MIME and magic bytes, size limit, dimension check), optional EXIF stripping, and WebP variants at 400/800/1600 px with `sharp`.
- Add `media.write` to the `CATALOG_ADMIN` role (and keep `product.write` for catalog changes). Every upload and delete is audited.
- Admin upload flow: multipart through the API for interactive uploads. A CLI/folder uploader handles the initial catalog batch and writes a manifest of `sku`, `media_key`, `url`, `width`, and `height`.
- Defer customer presigned uploads to the accounts sprint (Sprint 5), where they are reused by reviews and returns in Sprint 6. The API contract for them is documented now.
- Keep the storage adapter S3-compatible, so moving to another provider later does not touch product code.

### Admin Access
- Provision the owner account as `SUPER_ADMIN` and add the remaining staff roles from the seed.
- Build the admin shell: login with the existing email OTP and Google Sign-In, role guard, protected layout, error states, and logout.
- Add an admin account page for roles and permissions (PRD ADM-09). Enable audit logging for staff actions.
- Decide whether admin 2FA is required before public release. Customer 2FA remains P1 (PRD ACC-07); admin 2FA is a separate risk decision.

### Import Contract and Job Runtime
- Specify the import template v1: `Products`, `Variants`, and `Images` sheets. Keys are `product_slug` for products and `sku` for variants. Images reference `media_key` values from the media manifest; external `image_urls` are a fallback only.
- Define upsert semantics: patch by default, `status` defaults to `DRAFT`, and publishing stays a separate action.
- Define limits: CSV/XLSX up to 10 MB and 5,000 rows; partial success by default; optional `atomic=true`.
- Add the queue-backed job runner (BullMQ on Redis) and the `import_jobs` / `import_job_errors` design (DATABASE.md section 5.10). In `dev` and `staging`, the API process may run the job runner in-process.
- Specify the downloadable error report (CSV) and the retention policy for the source file and report.

### Search Infrastructure
- Provision Meilisearch (cloud or self-hosted) and define the index schema.
- Wire the queue-backed indexer plan. Indexing itself starts in Sprint 2.
- Record the search provider decision (Meilisearch for release 1, OpenSearch only if scale requires it).

**Gate 0.5:** a staff account can log in, upload an image, and see it served from the CDN; the import template, job schema, and search index schema are reviewed; the job queue is healthy in staging.

## 4. Phase 1 — Release 1 (35-38 weeks)

Eight sprints with clear themes. Sprints 1-3, 5, and 7 are 4 weeks; Sprints 4, 6, and 8 take 5-6 weeks. Phase 1 starts only after Gate 0.5.

### Sprint 1 — Catalog Admin and Bulk Import (4 weeks)

- [x] Complete `catalog` module: categories, products, variants, images, attributes. Backend only. Admin writes live under `/admin/v1` and require `product.write`. Brand CRUD, admin product lists, and search are separate bullets.
- Brand CRUD under `/admin/v1`.
- Admin product list with search, status filters, and pagination, plus minimal product, variant/SKU, and category forms in the admin app (ADM-01, ADM-02, ADM-04 category part).
- Attach images from the media library in the product form. Enforce the four-image minimum for publishable products (PDP-01); the current publish check only requires one image.
- Bulk product import via CSV or XLSX using the `import` module: job tables, template, dry-run validation, commit, downloadable error report, import history, limits, and audit events.
- Treat the media manifest as the source of media keys. Import must be rerunnable and idempotent by `product_slug` and `sku`.
- Import pilot with 150 to 300 SKUs, with the owner signing off on the error report and photo quality.

**Outcome:** the initial catalog is loaded with photos and structured data, and the import error report is usable by a non-developer.

### Sprint 2 — Storefront Catalog and Search (4 weeks)

- Storefront shell: promo bar, header, category menu, footer, and mobile navigation (NAV-01, NAV-05, NAV-06). Account and cart affordances (NAV-04) are wired with the Sprint 3 cart and Sprint 5 accounts.
- Category pages with filters and sorting (CAT-01, CAT-02, CAT-04).
- Product detail pages for PDP-01 to PDP-03, PDP-05, PDP-06, and PDP-09. PDP-02 shows variant prices, and PDP-03 shows the tax-inclusive price; live stock and the shipping estimate complete with Sprint 3. PDP-04, PDP-07, PDP-10, PDP-11, and PDP-12 ship with the sprints that build their dependencies.
- Meilisearch integration, index updates on catalog changes, and autocomplete search (NAV-03).
- Serve product images through the CDN with responsive WebP variants and `next/image`.
- Catalog and search caching, plus a k6 load test at the current catalog scale.

**Outcome:** shoppers can browse, search, and view real product data with responsive images.

### Sprint 3 — Inventory, Cart, and Shipping Rates (4 weeks)

- `inventory` module with stock levels, movements, and stock reservation in Redis and PostgreSQL (DATABASE.md section 21).
- Admin stock management with adjustments, history, low-stock alerts, and bulk stock import through the import job infrastructure (ADM-03, `STOCK_IMPORT`). Add `stock.write` to the roles that manage inventory.
- PDP-04 stock status and per-variant availability, backed by real inventory.
- `cart` module for guests and logged-in users, including cart merging (CRT-01 to CRT-03, CRT-05, CRT-07). Coupon input (CRT-06) ships with the promo engine in Sprint 6.
- Wire the product-page Buy Now and Add to Cart buttons (PDP-11) into the cart, and add the shipping estimate from Sprint 3 rates to PDP-03.
- `shipping` rate module: serviceability by postal code, rates, courier selection with at least three couriers, and the free-shipping threshold (SHP-07). Tracking-number creation and labels come in Sprint 5.
- Cache shipping rates and handle courier failures with clear fallbacks.

**Outcome:** a cart can be priced with real shipping options and stock is reserved safely.

### Sprint 4 — Checkout and Payments (5-6 weeks)

- `checkout` module with idempotency and price and stock validation (CHK-01 to CHK-04, CHK-08, CHK-10, CHK-11).
- Address entry for guests and selection of saved addresses through the ACC-03 API. Address-book management UI ships in Sprint 5.
- Payment integration: QRIS, e-wallets, virtual accounts, cards, PayLater, and manual bank transfer (PAY-01 to PAY-05, PAY-11, and CHK-06), plus retry, automatic refunds, and transaction history (PAY-08 to PAY-10).
- Payment webhooks with signature verification and duplicate event handling.
- Order expiry job and stock release (CHK-12).
- Sandbox testing for all scenarios in INTEGRATIONS_ID.md section 2.3.
- Admin refund and reconciliation flows.

**Outcome:** purchases can be completed through payment confirmation in sandbox.

### Sprint 5 — Shipping Execution, Accounts, and Notifications (4 weeks)

- Shipping tracking-number creation, labels, and status mapping for at least three couriers (JNE, J&T, SiCepat).
- Customer presigned uploads for the profile photo (ACC-02), using the same MIME and dimension policy but a 5 MB per-file limit. Reviews and returns reuse this in Sprint 6.
- Order tracking page and account pages (ACC-01 to ACC-08). Address-book management (ACC-03), order history, wishlist (ACC-05), and notification preferences are included; account consents complete in Sprint 7.
- Wishlist heart buttons on product cards and the product page (PDP-12).
- PDP-10 estimated arrival, using the shipping rates from Sprint 3.
- WhatsApp notifications (approved templates) and transactional email.
- Notification center and preferences (ACC-06).
- Admin order management: packing, labels, tracking numbers, cancellation (ADM-05), plus customer cancellation before shipment (CS-06).
- Delete-account requests capture the PDP request (ACC-08); fulfillment and data-request handling ship with privacy in Sprint 7.

**Outcome:** paid orders can be shipped, tracked, and followed by the customer.

### Sprint 6 — Promotions, Reviews, and Support (5-6 weeks)

- `promo` module: scheduled flash sales, countdown, vouchers, stacking rules, voucher input in the cart, and flash-sale pricing on product pages and checkout (PRM-01 to PRM-04, PRM-06, CRT-06).
- `review` module with moderation and customer photo uploads (REV-01 to REV-03, REV-06), plus the review display on the product page (PDP-07). Customer media uploads use presigned R2 URLs with the same MIME and dimension policy but a 5 MB per-file limit.
- Support module: tickets, return requests, and warranty claims, including photo evidence uploads (CS-01 to CS-03, CS-05 to CS-07).
- Admin: promotions, review moderation, and support queues (ADM-06, ADM-07).
- First flash-sale rehearsal with the queue and stock reservations.

**Outcome:** promotions, reviews, returns, and support are complete in staging.

### Sprint 7 — Homepage, Consent, and Admin Completion (4 weeks)

- Homepage with admin-managed blocks (HOM-01 to HOM-05, HOM-07, HOM-08).
- Content pages, FAQs, banners, consent banner, privacy pages, newsletter double opt-in, and consent withdrawal (ACC-10).
- Admin: users, store settings, reports, audit log, and banner management (ADM-04 banner part, ADM-08, ADM-10, ADM-11, ADM-12).
- Full flash-sale rehearsal with the queue and stock reservations.

**Outcome:** all P0 features are complete in staging and ready for user acceptance testing.

### Sprint 8 — Hardening and Launch (5-6 weeks)

- k6 load tests for catalog, search, checkout, and the 5,000-concurrent-user flash sale scenario. Fix bottlenecks found.
- Third-party penetration test and fixing of critical and high findings.
- Accessibility testing with screen readers and axe.
- UAT with the owner and a small group of prospective users; close severity 1 and 2 bugs.
- Monitoring dashboards, alerts, on-call rotation, and runbooks for payments, stock, media, and imports.
- Rollback procedure and incident communication drill.
- Move search indexing and import jobs to the dedicated worker process before public release if they still run in-process.
- Apply the admin 2FA decision before public release, including enrollment and recovery steps if required.
- Data reconciliation before launch: stock, catalog images, prices, and courier mappings.
- Training for CS and warehouse teams.
- **Soft launch (2 weeks):** limited invitations to 500 to 1,000 users, with one category and 150 SKUs. Monitor conversion, errors, satisfaction, and production payment smoke tests.
- **Public release:** after the release gate passes. The first flash sale is scheduled two weeks later, so stability is proven first.

**Outcome:** public release is live, with production payment and shipping smoke tests already completed in soft launch.

## 5. Release Gate

Public release happens only if all the following criteria are met:

| Category | Criteria | Owner |
|---|---|---|
| Functional | All P0 features pass UAT. No open severity 1 or 2 bugs. | QA and Product |
| Catalog | 150-300 SKUs loaded through the import template, with at least four images per product and verified specs. | Product and Catalog |
| Media | Product images and review photos are served from the CDN with WebP variants. Upload validation, delete protection, and audit work. | Engineering |
| Admin | Staff accounts use roles and permissions. Sensitive actions appear in the audit log. Admin 2FA decision is recorded and applied. | Engineering and Security |
| Payments | Each payment method succeeds in production with small test transactions during soft launch. | Finance and Backend |
| Shipping | At least three active couriers with working rates and tracking. | Operations |
| Performance | Mobile LCP p75 under 2.5 seconds. Catalog, search, checkout, and flash-sale load tests pass. | Engineering |
| Security | Penetration test completed. Critical and high findings closed. | Security |
| Privacy | Privacy policy published. Consent banner, newsletter double opt-in, and withdrawal work. | Legal and Engineering |
| Legal | NIB, NPWP, PSE, and product certifications for the initial catalog complete. | Legal |
| Tax | VAT configured and confirmed by the consultant. | Finance |
| Operations | Warehouse ready, return and claim SOPs available, CS team trained. | Operations |
| Monitoring | Dashboards and alerts active. On-call rotation in place. | DevOps |
| Rollback plan | Rollback procedure and incident communication tested. | Engineering |

## 6. Team

### 6.1 Solo Developer

This project is built and maintained by one person, Fauki Rijatul H. That person covers all engineering roles: backend, frontend, DevOps and observability, QA, and product decisions.

Non-engineering work (legal, tax, catalog content, warehouse, and customer success) is outside the codebase. It is handled by the owner directly or by external partners and consultants. The Owner columns in sections 5 and 14 name the function responsible, not a separate person.

### 6.2 Working Model

- One developer works through the branching flow in [BRANCHING.md](./docs/BRANCHING.md): one `feature/` branch per task, PR into `dev`, then promotion to `staging` and `main`.
- Each module has one owner, who is the same developer.
- Pull requests are self-reviewed and merged only after CI passes. Branch protection requires CI, not a second approval.
- Scope is planned to tolerate interruptions, since the schedule has no backup developer.

## 7. Methodology and Rhythm

- **Sprints:** 4 weeks for Phase 0.5 and 4 weeks for Phase 1, with Sprint 4, 6, and 8 taking 5-6 weeks. Phases 2 and 3 use 2-week sprints.
- **Progress tracking:** checkboxes in this roadmap, updated when each item is merged.
- **Planning:** once per week, to make sure the backlog is ready.
- **Review:** at the end of each sprint, check merged work against staging.
- **Retrospective:** at the end of each sprint, with one process improvement tracked.
- **Definition of Ready:** user stories have clear acceptance criteria, designs, and dependencies.
- **Definition of Done:** see section 8.

## 8. Definition of Done

A feature is considered done when:

- [ ] Pull request is merged after CI passes (solo maintainer, no second reviewer).
- [ ] Every new feature ships with its own tests in the same pull request. Backend uses Jest and frontend uses its test runner. Tests cover the new behavior and its edge cases, not only the happy path.
- [ ] Unit and integration tests pass in CI. Coverage meets the module standard.
- [ ] E2E tests for the main flow pass in CI.
- [ ] Follows DESIGN_SYSTEM.md (tokens, components, accessibility).
- [ ] Text is in Indonesian and follows the microcopy guidelines.
- [ ] No new errors in Sentry in staging for 24 hours.
- [ ] Logs and metrics are available for the feature.
- [ ] Audit events are recorded for sensitive actions.
- [ ] Media-bearing features deliver CDN URLs, responsive variants, alt text, and upload audit events.
- [ ] Import or bulk-data changes ship a template fixture and an error-report test.
- [ ] API or module documentation is updated (API.md, DATABASE.md), and the Swagger spec at `/docs` matches every endpoint, DTO, and error response the pull request adds or changes.
- [ ] QA tested in staging.
- [ ] Owner approves against the acceptance criteria in the PRD.

## 9. Schedule Risk Management

| Risk | Probability | Impact | Action |
|---|---|---|---|
| Payment gateway onboarding takes longer than expected | High | High | Start in week 1. Prepare two gateways. Use sandbox for development. |
| WhatsApp Business integration and template approval are slow | Medium | Medium | Start verification in week 1. Draft templates in Phase 0. Use SMS and email as backup. |
| PSE registration not complete at launch | Medium | High | Apply from phase 0. Set public launch date after PSE approval. |
| Courier status mapping needs many adjustments | High | Medium | Start with one main courier. Add others gradually. |
| Media pipeline or R2 onboarding is delayed | Medium | High | Build it in Phase 0.5, before import. Keep the storage adapter S3-compatible so a provider change is contained. |
| Catalog photo and import data quality below standard | High | High | Define photo and template standards in Phase 0. Dry-run the import and pilot 20 rows before the full 150-300 SKUs. |
| Admin scope grows before the catalog is loaded | Medium | Medium | Limit Phase 0.5 to admin access and media upload. Full admin pages ship sprint by sprint. |
| Search infrastructure or indexer is not ready | Medium | Medium | Provision Meilisearch in Phase 0.5. Keep pages usable when search is degraded. |
| Warehouse stock out of sync with the system | Medium | High | Initial stock count and daily reconciliation before soft launch. |
| Load test reveals major bottlenecks | Medium | High | Test catalog and search after Sprint 2, then checkout and flash sale in Sprint 8. |
| Solo developer unavailable (illness, burnout) | Medium | High | Keep documentation current, keep CI/CD automated, and plan scope with slack. |

## 10. After Release 1: Phase 2 (P1, 12-16 weeks)

Phase 2 priorities are re-ordered with data from soft launch and public release. The list below is larger than one 12-16 week window, so the first items that move the metrics are scheduled first; the rest roll into Phase 3 or a later addendum.

1. **Product comparison** (CAT-05), category-specific filters (CAT-03), synonym search (CAT-06), and mixed Indonesian/English search (CAT-07).
2. **Recommended for you** (HOM-06) with simple rules first, then a lightweight model.
3. **Instant delivery** (CHK-05) in Greater Jakarta and major cities.
4. **Credit card installments** (PAY-06) and COD (PAY-07, SHP-08) with tested limits.
5. **Tax invoices** (CHK-07), shipping insurance (CHK-09), and e-Faktur integration if research is complete.
6. **Price drop notifications** on the wishlist (ACC-05), save-for-later (CRT-04), and personal data download (ACC-09).
7. **Live chat with CS** (CS-04), product Q&A (PDP-08), seller replies (REV-04), and review reports (REV-05).
8. **Two-factor authentication for customers** (ACC-07).
9. **Multi-warehouse routing** and split shipments (SHP-05, SHP-06).
10. **Referral codes** (PRM-05).
11. **Basic loyalty** (points ledger and redemption) after a short PRD addendum.
12. **Additional couriers** (AnterAja and Ninja Xpress) when contracts are ready.

Phase 2 metrics: conversion, average order value, repeat purchase rate, and return rate per category.

## 11. Phase 3: Platform (Summary)

- **Seller marketplace:** onboarding, verification, commission, payouts, and seller dashboard. Requires stricter content and product oversight (INTEGRATIONS_ID.md section 9.4).
- **Mobile apps:** React Native with shared logic from web, or an enhanced PWA first.
- **Loyalty:** member tiers and richer points redemption after the basic Phase 2 program.
- **Trade-in:** assessment of used devices, pickup, and store credit.
- **Installation and repair:** partnerships with certified technicians.
- **Expansion:** English language and Southeast Asian markets, with regulatory review for each country.

Each phase 3 item requires its own PRD before work begins.

## 12. Success Metrics per Phase

| Phase | Main metric | Target |
|---|---|---|
| Soft launch | Checkout completion rate | ≥ 55% of users who add to cart |
| Soft launch | Payment failures caused by the system | < 1% |
| Public release (month 1) | Session-to-order conversion | ≥ 1.5% |
| Public release (month 3) | Session-to-order conversion | ≥ 2.0% |
| Public release (month 3) | Orders arriving within estimate | ≥ 90% |
| Public release (month 6) | Repeat buyers within 90 days | ≥ 25% |
| Phase 2 | Return rate | < 3% per category |
| Phase 2 | Customer service satisfaction (CSAT) | ≥ 4.5 out of 5 |

## 13. Operating Budget (Framework)

These figures are indicative and must be replaced with official quotes.

| Category | Components | Notes |
|---|---|---|
| Infrastructure | Cloud, CDN, R2 object storage, database, Redis | Initial scale; grows with traffic. |
| Media | Image variants, CDN delivery, storage growth | `sharp` processing is CPU-bound; bulk jobs run through the queue (in-process in `dev`/`staging`, dedicated worker before release). |
| Third-party services | Payment gateway (per-transaction fees), SMS, WhatsApp Cloud API direct from Meta (per-message fees by category, no platform fee), email (Resend free tier for login OTP, with a verified domain) | Charged per transaction and per message. |
| Search | Meilisearch (self-hosted or cloud) | Cheaper at the early stage. |
| Observability | Sentry, logs, metrics | Limit retention to control costs. |
| Security | Penetration testing, Turnstile, WAF | Penetration test per major release and every 6 months. |
| Legal and licensing | Consultants, notary, PSE, certifications | One-time at the start and periodic afterward. |
| Initial inventory | Stock capital for the release 1 catalog | The largest cost; planned with the finance team. |
| Marketing | Digital ads, influencers, and launch programs | Start with a small budget, then scale. |

Cost per order (including payment fees, shipping subsidies, packaging, and CS) must be calculated from the start so margins can be monitored.

## 14. Decisions Required

| No | Decision | Deadline | Owner |
|---|---|---|---|
| 1 | Final brand name and trademark check | Week 1 | CEO and Legal |
| 2 | Primary payment gateway | Week 3 | Finance and Engineering |
| 3 | Which couriers are in release 1 | Week 3 | Operations |
| 4 | Official warranty: which distributor, or store warranty only | Week 4 | Product and Legal |
| 5 | COD amount limits and service areas for the Phase 2 launch | Phase 2 planning | Product and Finance |
| 6 | Main warehouse location and capacity | Week 4 | Operations |
| 7 | VAT treatment and payment admin fees | Week 5 | Finance and tax consultant |
| 8 | First flash sale date | Sprint 8, at least 2 weeks after public release | Product and Marketing |
| 9 | Search provider (Meilisearch or OpenSearch) | Phase 0.5, week 1 | Engineering |
| 10 | Media storage and transformation (R2 + `sharp` or Cloudflare Images) | Phase 0.5, week 1 | Engineering |
| 11 | Admin upload path (API proxy for interactive, CLI/presigned for bulk) | Phase 0.5, week 1 | Engineering |
| 12 | Import key and image reference format (`media_key`, `media_id`, or external URL) | Phase 0.5, week 2 | Engineering and Product |
| 13 | Admin 2FA timing (recommended before public release) | Phase 0.5, week 2 | Engineering and Security |
| 14 | Production object-storage region and PDP Law review for user-uploaded media | Phase 0.5, with legal review | Legal and Engineering |
| 15 | Background job runtime: in-process in dev/staging, dedicated worker before public release | Phase 0.5, week 2 | Engineering |

## 15. Final Considerations

- Catalog quality and trust in product authenticity matter more than the number of SKUs. 150 verified products are better than 1,500 products with unclear origin.
- The features that most determine release 1 success are a reliable checkout, smooth payments, and trackable delivery. Other features can wait.
- Media and catalog import are shared platform capabilities, not side quests. They are built once, before the features that depend on them.
- Each later phase starts with data from the previous phase, not with assumptions.
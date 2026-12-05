# Roadmap and Execution Plan — Nusatronik

Version: 1.0 · Estimated total: 9 months to phase 2, then ongoing.

Time estimates are indicative and assume one developer (section 5). The final schedule is set after payment gateway and courier contracts are signed, since these often sit on the critical path.

## 1. Phases

| Phase | Name | Duration | Main goal |
|---|---|---|---|
| 0 | Foundation | 6 weeks | Repositories, base infrastructure, design, and third-party contracts. |
| 1 | Release 1 (complete MVP) | 12 weeks | Full online store for consumers, with all P0 features. |
| 2 | Growth | 8 weeks | P1 features: comparison, recommendations, basic loyalty, conversion optimization. |
| 3 | Platform | 12+ weeks | Seller marketplace, native mobile apps, full loyalty program. |

Each phase ends with a **gate** that must be passed before the next phase starts (see section 4).

## 2. Phase 0 — Foundation (6 weeks)

### Product and Design Preparation
- Finalize the PRD and open decisions (PRD section 11).
- High-fidelity designs for homepage, catalog, product, cart, checkout, account, and admin, based on DESIGN_SYSTEM.md.
- Usability testing with 8 to 10 prospective users from personas P1–P4.
- Initial catalog list: 150 to 300 SKUs for release 1.

### Contracts and Legal
- Start onboarding with payment gateways (Midtrans, with Xendit as backup).
- Start onboarding with couriers: JNE, J&T, SiCepat, AnterAja, and instant couriers.
- Start PSE registration with Komdigi, NIB, and WhatsApp Business verification.
- Prepare privacy policy, terms and conditions, and return policy (first drafts).
- Select a tax consultant and confirm VAT treatment.

### Infrastructure
- [x] Monorepo with pnpm workspaces (`backend`, `frontend-storefront`, `frontend-admin`, `shared`, `infra`, `docs`).
- [x] CI pipeline with GitHub Actions (install, lint, build, test).
- [x] CD and `dev` and `staging` environments. Pushes to `dev` and `staging` deploy the backend to Render. Both health endpoints return 200.
- [x] Terraform for networking, databases, Redis, object storage, and CDN. Covers the free-tier stack for `dev` and `staging` in `infra/terraform` (database, Redis, object storage, and backend hosting). CDN and networking come from the platforms. Applied for `dev` and `staging`.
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

**Gate 0:** staging environment running, login working, and payment gateway contract signed.

## 3. Phase 1 — Release 1 (12 weeks)

Divided into four main sprints with clear themes. Each sprint lasts 3 weeks.

### Sprint 1 — Catalog and Search

- [x] Complete `catalog` module: categories, products, variants, images, attributes. Backend only. Admin writes live under `/admin/v1` and require `product.write`. Brand CRUD, public product lists, and search are separate bullets.
- Bulk product import via CSV or XLSX with error reports.
- Category pages with filters and sorting (CAT-01 to CAT-04).
- Meilisearch integration and autocomplete search (NAV-03, CAT-06).
- Product detail pages (PDP-01 to PDP-09).
- Admin panel: product and category management (ADM-01, ADM-02, ADM-04).

**Outcome:** users can browse and view product details with real data.

### Sprint 2 — Cart, Checkout, and Payments

- `inventory` module with stock reservation in Redis and PostgreSQL (DATABASE.md section 21).
- `cart` module for guests and logged-in users, including cart merging.
- `checkout` module with idempotency and price and stock validation.
- Payment integration: QRIS, e-wallets, virtual accounts, cards, and PayLater.
- Payment webhooks with signature verification and duplicate event handling.
- Order expiry job and stock release.
- Sandbox testing for all scenarios in INTEGRATIONS_ID.md section 2.3.

**Outcome:** purchases can be completed through payment confirmation in sandbox.

### Sprint 3 — Shipping, Accounts, and Notifications

- `shipping` module with rates, courier selection, and tracking number creation.
- Integration with at least three couriers (JNE, J&T, SiCepat) with status mapping.
- Order tracking page and account pages (ACC-01 to ACC-07).
- Address book with region data and postal codes (ACC-03).
- WhatsApp notifications (approved templates) and transactional email.
- Notification center and preferences (ACC-06).
- Admin panel: orders, tracking numbers, and labels (ADM-05).

**Outcome:** orders can be shipped and tracked from start to delivery.

### Sprint 4 — Promotions, Reviews, Support, and Release Readiness

- `promo` module: scheduled flash sales, countdown, vouchers, and stacking rules (PRM-01 to PRM-06).
- `review` module with moderation (REV-01 to REV-06).
- `support` module: tickets, return requests, and warranty claims (CS-01 to CS-07).
- Homepage with blocks managed by admin (HOM-01 to HOM-08).
- Admin panel: promotions, moderation, basic reports, and audit log (ADM-06, ADM-07, ADM-10, ADM-11).
- Flash sale load test with k6 (5,000 concurrent users).
- Third-party penetration test and fixing of critical findings.
- Accessibility testing with screen readers.
- Training for CS and warehouse teams.

**Outcome:** all P0 features complete and ready for limited user testing.

### Soft Launch and Public Release

- **Soft launch (week 17):** limited invitations to 500 to 1,000 users, with one category and 150 SKUs. Monitor conversion, errors, and satisfaction.
- **Public release (week 18):** after the release gate passes. The first flash sale is scheduled two weeks later, so stability is proven first.

## 4. Release Gate

Public release happens only if all the following criteria are met:

| Category | Criteria | Owner |
|---|---|---|
| Functional | All P0 features pass UAT. No open severity 1 or 2 bugs. | QA and Product |
| Payments | Each payment method succeeds in production with test transactions. | Finance and Backend |
| Shipping | At least three active couriers with working tracking. | Operations |
| Performance | Mobile LCP p75 under 2.5 seconds. Load test passed. | Engineering |
| Security | Penetration test completed. Critical and high findings closed. | Security |
| Privacy | Privacy policy published. Consent banner and newsletter working. | Legal and Engineering |
| Legal | NIB, NPWP, PSE, and product certifications for the initial catalog complete. | Legal |
| Tax | VAT configured and confirmed by the consultant. | Finance |
| Operations | Warehouse ready, return and claim SOPs available, CS team trained. | Operations |
| Monitoring | Dashboards and alerts active. On-call rotation in place. | DevOps |
| Rollback plan | Rollback procedure and incident communication tested. | Engineering |

## 5. Team

### 5.1 Solo Developer

This project is built and maintained by one person, Fauki Rijatul H. That person covers all engineering roles: backend, frontend, DevOps and observability, QA, and product decisions.

Non-engineering work (legal, tax, catalog content, warehouse, and customer success) is outside the codebase. It is handled by the owner directly or by external partners and consultants. The Owner columns in sections 4, 8, and 13 name the function responsible, not a separate person.

### 5.2 Working Model

- One developer works through the branching flow in [BRANCHING.md](./docs/BRANCHING.md): one `feature/` branch per task, PR into `dev`, then promotion to `staging` and `main`.
- Each module has one owner, who is the same developer.
- Pull requests are self-reviewed and merged only after CI passes. Branch protection requires CI, not a second approval.
- Scope is planned to tolerate interruptions, since the schedule has no backup developer.

## 6. Methodology and Rhythm

- **Sprints:** 3 weeks for phase 1, 2 weeks for phases 2 and 3.
- **Progress tracking:** checkboxes in this roadmap, updated when each item is merged.
- **Planning:** once per week, to make sure the backlog is ready.
- **Review:** at the end of each sprint, check merged work against staging.
- **Retrospective:** at the end of each sprint, with one process improvement tracked.
- **Definition of Ready:** user stories have clear acceptance criteria, designs, and dependencies.
- **Definition of Done:** see section 7.

## 7. Definition of Done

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
- [ ] API or module documentation is updated (API.md, DATABASE.md), and the Swagger spec at `/docs` matches every endpoint, DTO, and error response the pull request adds or changes.
- [ ] QA tested in staging.
- [ ] Owner approves against the acceptance criteria in the PRD.

## 8. Schedule Risk Management

| Risk | Probability | Impact | Action |
|---|---|---|---|
| Payment gateway onboarding takes longer than expected | High | High | Start in week 1. Prepare two gateways. Use sandbox for development. |
| WhatsApp Business integration and template approval are slow | Medium | Medium | Start verification in week 1. Use SMS and email as backup. |
| PSE registration not complete at launch | Medium | High | Apply from phase 0. Set public launch date after PSE approval. |
| Courier status mapping needs many adjustments | High | Medium | Start with one main courier. Add others gradually. |
| Product photo and data quality below standard | Medium | Medium | Set photo standards in phase 0. Use catalog templates. |
| Warehouse stock out of sync with the system | Medium | High | Initial stock count and daily reconciliation before soft launch. |
| Load test reveals major bottlenecks | Medium | High | Load test in weeks 15 and 17, not only at the end. |
| Solo developer unavailable (illness, burnout) | Medium | High | Keep documentation current, keep CI/CD automated, and plan scope with slack. |

## 9. After Release 1: Phase 2 (P1)

Phase 2 priorities based on impact and soft launch data:

1. **Product comparison** (CAT-05) and category-specific filters (CAT-03).
2. **Recommended for you** (HOM-06) with simple rules first, then a lightweight model.
3. **Instant delivery** (CHK-05) in Greater Jakarta and major cities.
4. **Credit card installments** (PAY-06) and COD (PAY-07) with tested limits.
5. **Tax invoices** (CHK-07), with e-Faktur integration if research is complete.
6. **Price drop notifications** on the wishlist (ACC-05).
7. **Live chat with CS** (CS-04) and product Q&A (PDP-08).
8. **Two-factor authentication** (ACC-07) and personal data download (ACC-09).
9. **Multi-warehouse routing** and split shipments (SHP-05, SHP-06).
10. **Referral codes** (PRM-05) and seller replies on reviews (REV-04).

Phase 2 metrics: conversion, average order value, repeat purchase rate, and return rate per category.

## 10. Phase 3: Platform (Summary)

- **Seller marketplace:** onboarding, verification, commission, payouts, and seller dashboard. Requires stricter content and product oversight (INTEGRATIONS_ID.md section 9.4).
- **Mobile apps:** React Native with shared logic from web, or an enhanced PWA first.
- **Loyalty:** points, member tiers, and points redemption. Requires a new module with a points ledger.
- **Trade-in:** assessment of used devices, pickup, and store credit.
- **Installation and repair:** partnerships with certified technicians.
- **Expansion:** English language and Southeast Asian markets, with regulatory review for each country.

Each phase 3 item requires its own PRD before work begins.

## 11. Success Metrics per Phase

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

## 12. Operating Budget (Framework)

These figures are indicative and must be replaced with official quotes.

| Category | Components | Notes |
|---|---|---|
| Infrastructure | Cloud, CDN, object storage, database, Redis | Initial scale; grows with traffic. |
| Third-party services | Payment gateway (per-transaction fees), SMS, WhatsApp Cloud API direct from Meta (per-message fees by category, no platform fee), email (Resend free tier for login OTP, with a verified domain) | Charged per transaction and per message. |
| Search | Meilisearch (self-hosted or cloud) | Cheaper at the early stage. |
| Observability | Sentry, logs, metrics | Limit retention to control costs. |
| Security | Penetration testing, Turnstile, WAF | Penetration test per major release and every 6 months. |
| Legal and licensing | Consultants, notary, PSE, certifications | One-time at the start and periodic afterward. |
| Initial inventory | Stock capital for the release 1 catalog | The largest cost; planned with the finance team. |
| Marketing | Digital ads, influencers, and launch programs | Start with a small budget, then scale. |

Cost per order (including payment fees, shipping subsidies, packaging, and CS) must be calculated from the start so margins can be monitored.

## 13. Decisions Required

| No | Decision | Deadline | Owner |
|---|---|---|---|
| 1 | Final brand name and trademark check | Week 1 | CEO and Legal |
| 2 | Primary payment gateway | Week 3 | Finance and Engineering |
| 3 | Which couriers are in release 1 | Week 3 | Operations |
| 4 | Official warranty: which distributor, or store warranty only | Week 4 | Product and Legal |
| 5 | Whether COD is in release 1 | Week 4 | Product and Finance |
| 6 | Main warehouse location and capacity | Week 4 | Operations |
| 7 | VAT treatment and payment admin fees | Week 5 | Finance and tax consultant |
| 8 | First flash sale date | Week 12 | Product and Marketing |
| 9 | Search provider (Meilisearch or OpenSearch) | Week 6 | Engineering |

## 14. Final Considerations

- Catalog quality and trust in product authenticity matter more than the number of SKUs. 150 verified products are better than 1,500 products with unclear origin.
- The features that most determine release 1 success are a reliable checkout, smooth payments, and trackable delivery. Other features can wait.
- Each later phase starts with data from the previous phase, not with assumptions.

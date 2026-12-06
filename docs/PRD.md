# PRD — Nusatronik: Online Electronics Store for Indonesia

Version: 1.1 · Status: Draft · Owner: Product Lead

## 1. Summary

Nusatronik is an online store selling laptops, smartphones, audio, wearables, smart home devices, gaming, cameras, and electronics accessories to customers across Indonesia. The core product is more than a catalog. It is a trusted shopping experience: clear prices, accurate stock, genuine products, fast delivery, and payment methods that match how Indonesians actually pay.

## 2. Background and Problems

Electronics buyers in Indonesia commonly face these problems:

- **Doubt about authenticity.** Many sellers counterfeit products or sell black-market (BM) goods with fake warranties.
- **Unclear prices.** Shipping, service fees, and discounts often appear only at the end of checkout.
- **Limited payment options.** Many buyers do not have credit cards and prefer QRIS, e-wallets, or installments.
- **Unreliable delivery.** Estimated arrival dates are often wrong, and tracking numbers are hard to follow.
- **Complicated warranty and returns.** Official warranty claims (iBox, Erafone, distributors) are often hard to file online.

Nusatronik addresses these with authenticity verification, all-in prices shown upfront, complete local payment options, and warranty support.

## 3. Goals and Success Metrics

| Goal | Metric | Target 6 months after launch |
|---|---|---|
| Purchase conversion | Conversion rate (session → order) | ≥ 2.0% |
| Trust | Rate of complaints about non-genuine products | < 0.1% of orders |
| Delivery satisfaction | Orders arriving within estimate | ≥ 92% |
| Retention | Repeat buyers within 90 days | ≥ 25% |
| Performance | Mobile homepage LCP | < 2.5 seconds (p75) |
| Payments | Successful payment transactions | ≥ 97% |
| Support | CS first response time | < 2 minutes (during business hours) |

## 4. User Personas

**P1 — Rani, 27, office employee in Jakarta.** Buys a work laptop and earbuds. Very sensitive to price and reviews. Uses GoPay and SPayLater. Needs product views that work well on a phone.

**P2 — Bima, 34, creative freelancer in Bandung.** Buys cameras, SSDs, and monitors. Needs detailed specs, product comparisons, and official warranty. Often pays by BCA virtual account transfer.

**P3 — Dimas, 19, university student in Yogyakarta.** Buys smartphones and accessories on a tight budget. Very interested in flash sales and vouchers. Pays with OVO or COD for small orders.

**P4 — Mrs. Sari, 45, small business owner in Surabaya.** Buys smart bulbs, CCTV, and store devices for business use. Needs official invoices with NPWP (tax ID) and bulk purchasing.

**Admin (internal)** — catalog, promotions, and operations teams.
**Seller (later phase)** — partner stores selling on the marketplace.

## 5. Scope

### 5.1 In Scope (Release 1)

- Homepage with hero, categories, trending products, flash offers, new arrivals, and newsletter (per the reference design).
- Catalog, category pages, product detail pages, search, and filters.
- Cart, checkout, payment, and order confirmation.
- Accounts, addresses, wishlist, order history, and shipment tracking.
- Product ratings and reviews.
- Vouchers and flash sales with countdown timers.
- Admin panel for catalog, stock, orders, promotions, and users.
- Help pages, returns, warranty, and contact information.
- Email and WhatsApp notifications for transactions.

### 5.2 Out of Scope (Release 1)

- Multi-seller marketplace (phase 3).
- Native mobile apps (launch as PWA first).
- Bank 0% installment handled directly by our system (handled by PayLater partners and credit card issuers).
- Home installation and repair services.
- Loyalty points program with redemption for goods (phase 2).

## 6. Detailed Features

Priority: **P0** = required for release 1, **P1** = 3 months, **P2** = after stabilization.

### 6.1 Navigation and Header

| ID | Feature | Priority | Description |
|---|---|---|---|
| NAV-01 | Top promo bar | P0 | Free shipping minimum spend message, help link, and order tracking link. |
| NAV-02 | Currency selector | P1 | Locked to IDR for release 1. Considered only if we expand abroad. |
| NAV-03 | Global search | P0 | Search with autocomplete, spelling correction, and search history. |
| NAV-04 | Account and cart | P0 | Login icon, wishlist, and cart with item count. |
| NAV-05 | Category menu | P0 | "All Categories" dropdown and main category menu. |
| NAV-06 | Sticky mobile navigation | P0 | Compact header and bottom navigation (Home, Categories, Cart, Account). |

### 6.2 Homepage

| ID | Feature | Priority | Description |
|---|---|---|---|
| HOM-01 | Hero banner carousel | P0 | Promotional banners, max 5 slides, with pausable autoplay and keyboard controls. |
| HOM-02 | Round category icons | P0 | Laptops, Smartphones, Audio, Wearables, Smart Home, Gaming, Cameras, Accessories. Managed from admin. |
| HOM-03 | Trending products | P0 | Based on sales in the last 7 days and ratings. |
| HOM-04 | Flash offers | P0 | Promo block with countdown and limited stock. |
| HOM-05 | New arrivals | P0 | Products added to the catalog in the last 30 days. |
| HOM-06 | Recommended for you | P1 | For logged-in users: based on browsing and purchase history. For guests: popular products. |
| HOM-07 | Store benefits | P0 | Free shipping, 7-day returns, 24/7 support, genuine products. |
| HOM-08 | Newsletter | P0 | Email signup with explicit consent per the PDP Law. |

### 6.3 Catalog and Search

| ID | Feature | Priority | Description |
|---|---|---|---|
| CAT-01 | Category pages | P0 | Product grid with sorting and pagination (or infinite scroll with a "load more" button). |
| CAT-02 | Filters | P0 | Price, brand, rating, availability, condition (new), warehouse location, and shipping method. |
| CAT-03 | Category-specific filters | P1 | Examples: RAM, storage, and processor for laptops; battery capacity for smartphones. |
| CAT-04 | Sorting | P0 | Relevance, best selling, price low to high, price high to low, newest, highest rated. |
| CAT-05 | Product comparison | P1 | Compare up to 3 products side by side. |
| CAT-06 | Synonym search | P1 | Examples: "hp" = "smartphone", "earphone" = "earbuds" = "TWS". |
| CAT-07 | Indonesian and English search | P1 | Supports mixed terms such as "charger iphone 20w". |

### 6.4 Product Page

| ID | Feature | Priority | Description |
|---|---|---|---|
| PDP-01 | Image gallery | P0 | At least 4 images, zoom, and video when available. |
| PDP-02 | Variants | P0 | Color, capacity, and configuration. Price and stock change per variant. |
| PDP-03 | All-in price | P0 | Price includes VAT (PPN). Shipping shown based on destination postal code. |
| PDP-04 | Stock status | P0 | "Available", "X units left", or "Pre-order" with ship date. |
| PDP-05 | Specifications | P0 | Structured spec table, not just text. |
| PDP-06 | Authenticity and warranty | P0 | "100% Original" label, warranty type (official distributor, international, or store), and warranty period. |
| PDP-07 | Reviews | P0 | Rating, reviews, buyer photos, and "Verified Purchase" label. |
| PDP-08 | Product Q&A | P1 | Public questions answered by admin or other buyers. |
| PDP-09 | Related products | P0 | Compatible accessories and similar products. |
| PDP-10 | Estimated arrival | P0 | Calculated from postal code and available couriers. |
| PDP-11 | Buy buttons | P0 | "Buy Now" (goes directly to checkout) and "Add to Cart". |
| PDP-12 | Wishlist | P0 | Heart button on cards and product pages. |

### 6.5 Cart

| ID | Feature | Priority | Description |
|---|---|---|---|
| CRT-01 | Persistent cart | P0 | Saved for guests (cookie/local storage) and synced on login. |
| CRT-02 | Change quantity and remove | P0 | Limited by stock and per-account purchase limits. |
| CRT-03 | Select items for checkout | P0 | Checkbox per item and select all. |
| CRT-04 | Save for later | P1 | Moves an item to the wishlist. |
| CRT-05 | Price and stock validation | P0 | If price or stock changed, the user is notified before checkout. |
| CRT-06 | Coupons in cart | P0 | Voucher input with clear messages if invalid or not eligible. |
| CRT-07 | Summary breakdown | P0 | Subtotal, discounts, estimated shipping, service fee (if any), and total. |

### 6.6 Checkout

| ID | Feature | Priority | Description |
|---|---|---|---|
| CHK-01 | Guest checkout | P0 | No account required. Option to create an account after payment. |
| CHK-02 | Login or sign up | P0 | Email OTP and Google Sign-In. |
| CHK-03 | Shipping address | P0 | Choose a saved address or enter a new one. Autocomplete for district and postal code. |
| CHK-04 | Courier selection | P0 | List of couriers with price, estimate, and "Fastest" / "Cheapest" labels. |
| CHK-05 | Instant delivery | P1 | Instant couriers (GoSend, GrabExpress) in selected areas of Greater Jakarta and major cities. |
| CHK-06 | Payment options | P0 | QRIS, e-wallets, virtual accounts, credit cards, PayLater, and manual transfer. COD is phase 2 (PAY-07). |
| CHK-07 | Tax invoice | P1 | Option to enter NPWP and company name for a tax invoice. |
| CHK-08 | Order notes | P0 | Note for courier or seller (max 200 characters). |
| CHK-09 | Shipping insurance | P1 | Optional insurance for high-value items (laptops, cameras). |
| CHK-10 | Review and confirm | P0 | Final review before payment, including terms and conditions. |
| CHK-11 | Idempotency | P0 | Prevents duplicate orders if the button is pressed repeatedly or the connection drops. |
| CHK-12 | Payment deadline | P0 | Virtual accounts and QRIS are valid for 24 hours (configurable per method). Orders are automatically cancelled and stock released when the deadline passes. |

### 6.7 Payments

| ID | Feature | Priority | Description |
|---|---|---|---|
| PAY-01 | QRIS | P0 | Dynamic QR, works with all e-wallets that support QRIS. |
| PAY-02 | E-wallets | P0 | GoPay, OVO, DANA, ShopeePay, and LinkAja. |
| PAY-03 | Virtual accounts | P0 | BCA, Mandiri, BNI, BRI, Permata, and CIMB Niaga. |
| PAY-04 | Credit and debit cards | P0 | Visa, Mastercard, JCB with 3D Secure. |
| PAY-05 | PayLater | P0 | Akulaku, Kredivo, SPayLater (depending on contract and limit). |
| PAY-06 | Credit card installments | P1 | 3, 6, and 12-month tenors on selected products with minimum spend. |
| PAY-07 | COD | P1 | Only for specific areas and amounts, with a COD fee and phone number verification. |
| PAY-08 | Retry payment | P0 | Unpaid orders can be paid again while still valid. |
| PAY-09 | Automatic refunds | P0 | Refund to wallet, bank account, or original method per policy. |
| PAY-10 | Transaction history | P0 | Every transaction recorded with status and reference. |
| PAY-11 | Manual bank transfer | P0 | Transfer to the store account with a unique amount and manual reconciliation. |

### 6.8 Shipping and Tracking

| ID | Feature | Priority | Description |
|---|---|---|---|
| SHP-01 | Courier integration | P0 | JNE, J&T, and SiCepat at launch. AnterAja and Ninja Xpress are added after launch when contracts are ready. |
| SHP-02 | Automatic airway bill (AWB) | P0 | Tracking number generated when the order is packed and sent to the buyer. |
| SHP-03 | Tracking | P0 | Statuses: Awaiting Payment, Processing, Packed, Shipped, Delivered, Cancelled, Returned. |
| SHP-04 | Order tracking page | P0 | Accessible without login using order number and email or phone. |
| SHP-05 | Warehouses and multi-warehouse | P1 | Stock from the nearest warehouse. Shipping cost calculated from the origin warehouse. |
| SHP-06 | Split shipments | P1 | One order can have multiple packages if stock comes from different warehouses. |
| SHP-07 | Free shipping | P0 | Free shipping for regular courier on purchases above Rp 50,000, per promo rules. |
| SHP-08 | Courier COD service | P1 | Cash collection at delivery with recorded remittance. |

### 6.9 User Accounts

| ID | Feature | Priority | Description |
|---|---|---|---|
| ACC-01 | Sign up and login | P0 | Email OTP and Google Sign-In. |
| ACC-02 | Profile | P0 | Name, email, phone number, birth date (optional), and photo. |
| ACC-03 | Address book | P0 | Up to 10 addresses with one default. |
| ACC-04 | Order history | P0 | List of orders with status, filters, and "buy again" button. |
| ACC-05 | Wishlist | P0 | Favorite products list, with price drop notifications (P1). |
| ACC-06 | Notifications | P0 | In-app notification center with preferences per category. |
| ACC-07 | Security | P0 | Change password, device list, and log out of all devices. Two-factor authentication (P1). |
| ACC-08 | Delete account | P0 | Data deletion request per PDP Law, except transaction records that must be retained. |
| ACC-09 | Download personal data | P1 | Export personal data as JSON or PDF. |
| ACC-10 | Manage consents | P0 | Marketing consent settings that can be withdrawn at any time. |

### 6.10 Reviews and Ratings

| ID | Feature | Priority | Description |
|---|---|---|---|
| REV-01 | Write a review | P0 | Only for buyers with a completed order (status Delivered). |
| REV-02 | Star rating | P0 | 1 to 5 stars, with text and up to 5 photos. |
| REV-03 | Moderation | P0 | Automatic filtering for offensive language and spam, with manual review. |
| REV-04 | Seller reply | P1 | Seller or admin can reply to reviews. |
| REV-05 | Report review | P1 | Users can report inappropriate reviews. |
| REV-06 | Rating summary | P0 | Average, star distribution, and topic labels (e.g., "long battery life"). |

### 6.11 Promotions, Vouchers, and Flash Sales

| ID | Feature | Priority | Description |
|---|---|---|---|
| PRM-01 | Scheduled flash sales | P0 | Start and end times, stock per period, and purchase limit per account. |
| PRM-02 | Countdown | P0 | Shown on the homepage and product pages. |
| PRM-03 | Store vouchers | P0 | Percentage or fixed discount, minimum spend, and quota. |
| PRM-04 | Shipping vouchers | P0 | Shipping discount with a maximum cap. |
| PRM-05 | Referral codes | P1 | Users get a voucher when a referred friend completes a purchase. |
| PRM-06 | Stacking rules | P0 | Only one store voucher and one shipping voucher per transaction, unless stated otherwise. |
| PRM-07 | Cashback | P2 | Balance returned after order completion. |

### 6.12 Customer Service

| ID | Feature | Priority | Description |
|---|---|---|---|
| CS-01 | Help center | P0 | FAQs by topic: orders, payments, shipping, returns, warranty. |
| CS-02 | Return requests | P0 | Returns within 7 days of delivery for damaged or incorrect items. Photo evidence required. |
| CS-03 | Warranty claims | P0 | Claim form with serial number and proof of purchase. |
| CS-04 | In-app chat with CS | P1 | Chat with operating hours and queueing. |
| CS-05 | WhatsApp Business | P0 | Link to WhatsApp for general questions. |
| CS-06 | Order cancellation | P0 | Can be cancelled before status Shipped. |
| CS-07 | Support tickets | P0 | Ticket number and conversation history. |

### 6.13 Admin Panel

| ID | Feature | Priority | Description |
|---|---|---|---|
| ADM-01 | Product management | P0 | Create, edit, deactivate, and bulk import via CSV or Excel. |
| ADM-02 | Variant and SKU management | P0 | Price, stock, and weight per SKU. |
| ADM-03 | Stock management | P0 | Stock adjustments with notes, change history, and low-stock alerts. |
| ADM-04 | Category and banner management | P0 | Set order and publishing schedule. |
| ADM-05 | Order management | P0 | Process orders, print labels, enter tracking numbers, and cancel. |
| ADM-06 | Promotion management | P0 | Create and manage flash sales, vouchers, and quotas. |
| ADM-07 | Review moderation | P0 | Approve, reject, or hide reviews. |
| ADM-08 | User management | P0 | Search users, view history, and handle PDP requests. |
| ADM-09 | Roles and permissions | P0 | Super admin, catalog admin, order admin, promo admin, CS agent. |
| ADM-10 | Reports | P0 | Sales, conversion, best sellers, and payment reconciliation. |
| ADM-11 | Activity log | P0 | All changes to sensitive data recorded with user and time. |
| ADM-12 | Store settings | P0 | Store name, contact details, operating hours, and policies. |

Admin access uses the existing email OTP and Google Sign-In plus staff roles (ADM-09). Media upload and bulk import are part of ADM-01; uploaded media is managed in a shared library so the same assets can be used by products, categories, banners, reviews, and return evidence. Admin 2FA timing is decided before public release (see ROADMAP decisions); customer 2FA remains P1 (ACC-07).

### 6.14 Later Phase Features (Phase 3)

- Multi-seller marketplace with onboarding, commission, and payouts.
- Loyalty program: points from purchases, member tiers, and points redemption.
- Native mobile apps (Android and iOS).
- Advanced machine-learning recommendations beyond the Phase 2 lightweight model.
- Trade-in of old devices.
- Installation and repair services integration.
- Multi-language (English) and expansion to Southeast Asia.

## 7. Main User Flows

### 7.1 Purchase from Homepage to Confirmation

1. The user opens the homepage and sees flash offers.
2. The user clicks a product, selects a variant, and adds it to the cart.
3. The cart shows a summary. The user selects items and proceeds to checkout.
4. The user enters an address with postal code. The system shows courier options.
5. The user selects a payment method and clicks "Pay Now".
6. The system creates the order, reserves stock, and displays payment instructions.
7. After payment is confirmed via webhook, the status becomes "Processing" and the buyer receives a notification.
8. The warehouse packs the items and a tracking number is generated. Status changes to "Shipped".
9. The courier delivers the package. The buyer receives a notification for each status change.
10. The order is delivered. The buyer can write a review.

### 7.2 Exceptions to Handle

- **Out of stock at checkout:** the order is rejected for that item. The user can continue without it or wait for restock.
- **Payment failed:** the user can try another method. Stock stays reserved until the deadline.
- **Payment arrives after the order expired:** the system attempts to re-reserve stock. If that fails, an automatic refund runs and the user is notified.
- **Courier unavailable:** the courier option is hidden and alternatives are offered.
- **Lost or damaged package:** the buyer opens a ticket. Operations files a claim with the courier and offers a refund or resend.

## 8. Non-Functional Requirements

| Category | Requirement |
|---|---|
| Performance | LCP < 2.5 s, INP < 200 ms, CLS < 0.1 on mobile over 4G. |
| Availability | 99.9% monthly uptime, excluding scheduled maintenance. |
| Scalability | Supports 5,000 concurrent users during flash sales, with a queue for checkout. |
| Security | HTTPS, encryption of sensitive data, OWASP Top 10 protection, rate limiting, CAPTCHA on login and guest checkout. |
| Privacy | Complies with PDP Law No. 27 of 2022. Personal data stored on compliant servers and encrypted at rest. |
| Accessibility | Follows WCAG 2.1 level AA. See DESIGN_SYSTEM.md. |
| Localization | Bahasa Indonesia as the primary language. IDR format, date format `d MMMM yyyy`, WIB time zone. |
| Browsers | Chrome, Safari, Edge, Firefox, and Samsung Internet, last two major versions. |
| Devices | Mobile-first. Supports screens down to 360 px wide. |
| Observability | Centralized logs, business and technical metrics, error tracking, and alerts. |
| Audit | All changes to prices, stock, and order status are recorded. |
| Backup | Daily backups with 30-day retention. Restore tested monthly. |

## 9. Assumptions and Dependencies

- Stock is managed from Nusatronik warehouses or from authorized distributor partners.
- Official warranty products require a cooperation letter from an official distributor or importer. Without it, only store warranty is offered.
- Contracts with payment gateways and couriers are signed before the integration phase. See INTEGRATIONS_ID.md.
- Product content (photos, specs, descriptions) is prepared by the catalog team.
- Product photos are delivered as JPEG, PNG, or WebP with at least 1200 px on the long edge, at least four images per product, and SKU-based filenames for bulk import.
- Legal approves terms and conditions, privacy policy, and return policy.

## 10. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Traffic spikes during flash sales cause slowness or overselling | High | Checkout queue, locked stock reservation, load testing before events, virtual waiting room. |
| Counterfeit or black-market products enter the catalog | High | Only verified suppliers, authenticity labels, inbound audit process. |
| Mass payment failures from one bank | Medium | Multiple payment methods and per-method monitoring. |
| Couriers frequently late | Medium | Multiple couriers and realistic delivery estimates. |
| Customer personal data leak | High | Encryption, role-based access, audit logs, security training. |
| PSE registration with Komdigi delayed | High | Register PSE before public launch. |
| Stock mismatch between warehouses | Medium | Daily reconciliation and buffer stock. |
| Product photo and import data quality below standard | High | Define photo/template standards in phase 0, dry-run imports, and pilot 20 rows before the full catalog. |
| Media storage or CDN misconfigured | Medium | Validate the R2/CDN round trip in Phase 0.5, monitor upload failures, and keep the storage adapter S3-compatible. |

## 11. Open Questions

1. Will official warranty use a specific distributor, or start with store warranty only?
2. What COD amount limits and service areas apply when COD launches in phase 2 (PAY-07)?
3. Must flash sale prices be reduced at the source before going live, or set per variant?
4. Is an official e-Faktur tax invoice integration with DJP required from the start?
5. Which production object-storage region satisfies ADR-005 for user-uploaded media review and support evidence?

## 12. Release 1 Acceptance Criteria

- All P0 features in section 6 work on the latest Chrome and Safari, and on Android and iOS.
- A user can complete a purchase from the homepage to a paid order within 3 minutes without help.
- QRIS, e-wallet, and virtual account payments are recorded correctly in the system and reports.
- The initial catalog of 150-300 SKUs is loaded through the import template, with at least four images per product served from the CDN.
- Staff log in with roles and permissions, and sensitive admin actions appear in the audit log.
- Order tracking shows the latest courier status for at least 95% of shipments.
- A 5,000-concurrent-user load test passes without overselling.
- Privacy policy, terms and conditions, and return policy are published.
- PSE registration with Komdigi is approved.

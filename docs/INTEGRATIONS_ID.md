# Integrations and Indonesian Compliance — Nusatronik

Version: 1.1 · Status: Draft · Note: this document is not legal or tax advice. Every regulatory point must be verified by the legal team and a tax consultant before launch, because rules can change.

## 1. Integration Overview

| Category | Primary choice | Backup | Status |
|---|---|---|---|
| Payment gateway | Midtrans | Xendit | Contract under evaluation |
| Couriers | JNE, J&T, SiCepat | AnterAja, Ninja Xpress | API onboarding |
| Instant couriers | GoSend | GrabExpress | Partner onboarding |
| WhatsApp messages | WhatsApp Cloud API direct from Meta (pay per message, no subscription, no BSP fee) | SMS gateway | Business number verification |
| Transactional email | Amazon SES (Asia Pacific region) | Local SMTP provider | Ready |
| Login OTP email | Resend (HTTP API, verified sender domain) | Amazon SES or another transactional email provider | Resend API key and verified domain |
| SMS OTP | Registered official SMS provider | Second backup | Ready |
| Social login | Google Sign-In | — | Ready |
| Anti-bot | Cloudflare Turnstile | — | Ready |
| Analytics | GA4 and server-side tracking | — | Needs privacy approval |
| Error monitoring | Sentry (EU or US region, with masking) | — | Needs DPA |
| Object storage and image delivery | Cloudflare R2 (S3-compatible) plus Cloudflare CDN | AWS S3 or Alibaba Cloud Jakarta for production | Buckets provisioned; credentials/CORS/CDN pending Phase 0.5; production region pending legal review |
| Tax invoicing | Official e-Faktur / PJAP provider | Manual creation | Research |
| Label printing | Each courier's API | — | Follows courier |

Principle: each integration has its own adapter in `backend/src/integrations/`, with a uniform interface. Switching providers does not require changes in business modules.

## 2. Payment Gateway

### 2.1 Supported Payment Methods

| Group | Methods | Notes |
|---|---|---|
| QRIS | Dynamic QRIS | Works with all e-wallets registered for QRIS. Valid for 24 hours. |
| E-wallets | GoPay, OVO, DANA, ShopeePay, LinkAja | Deeplink to the app. Falls back to QRIS if the app is not installed. |
| Virtual accounts | BCA, Mandiri, BNI, BRI, Permata, CIMB Niaga | Unique VA number per order. Validity can be configured (default 24 hours). |
| Cards | Visa, Mastercard, JCB | 3D Secure required. Tokenization for saved cards (P1). |
| PayLater | Akulaku, Kredivo, SPayLater | Limit depends on user. Minimum transaction per contract. |
| Credit card installments | 3, 6, and 12-month tenors | Only for selected products and minimum spend. Depends on issuing bank. |
| COD | Cash paid to the courier | See section 2.5. |
| Manual transfer | Transfer to store account | Backup only. Matched manually by finance. |

### 2.2 Technical Flow

1. The backend creates a transaction at the gateway with the internal `order_id` as reference.
2. The gateway returns payment instructions (QR string, VA number, deeplink, or redirect URL).
3. The buyer completes payment outside the app.
4. The gateway sends a webhook to `/webhooks/payments/midtrans`.
5. The backend verifies the signature, stores the event, and updates the order status (see DATABASE.md section 21).
6. The client receives the update via WebSocket or polling.

For Midtrans, signature verification uses SHA-512 over `order_id`, `status_code`, `gross_amount`, and the server key. Every webhook is tested in sandbox before production.

### 2.3 Payment Test Scenarios

| Scenario | Expected result |
|---|---|
| Payment succeeds before deadline | Order `PAID`, stock converted, notification sent. |
| Payment succeeds after order is `EXPIRED` | Attempt re-reservation. If stock exists, order is restored. If not, automatic refund. |
| Payment fails | Buyer offered another method. Stock stays reserved until the deadline. |
| Webhook arrives twice | Second event ignored. |
| Webhook arrives before the API response | Event stored and matched when the transaction is available. |
| Invalid signature | Rejected with 401, logged as suspicious attempt. |
| Underpayment or overpayment | Flagged for manual review. |
| Partial refund | Status `PARTIALLY_REFUNDED`, remaining amount tracked. |

### 2.4 Fees and Reconciliation

- Gateway fees are recorded in `payments.fee_amount` and separated from gross revenue.
- Daily reconciliation matches gateway settlement reports with `payments`. Differences are shown in the finance panel.
- Payment admin fees can be shown to buyers or absorbed by the store. This decision must be consistent with the pricing policy and disclosed at checkout (see PRD CHK-05 and CHK-10).

### 2.5 COD Rules

COD is a phase 2 feature (PRD PAY-07 and SHP-08). The rules below apply when it launches.

- Only for addresses in zones served by a COD-enabled courier.
- Maximum order value is set (initial example: Rp 5,000,000).
- Additional COD fee is shown before the buyer selects it.
- Phone number is verified with WhatsApp OTP before a COD order is processed.
- Buyers with repeated COD cancellations can be removed from the COD option.
- COD remittances from couriers are matched to orders daily.

### 2.6 Cards and Security

- Card data never passes through Nusatronik servers. Card input happens on the gateway's page or an iframe provided by the gateway.
- Compliance target: PCI DSS SAQ A.
- Tokenization for saved cards uses the gateway's tokens.

## 3. Couriers and Logistics

### 3.1 Supported Couriers

| Courier | Services | Estimate (example) | COD | Insurance | Notes |
|---|---|---|---|---|---|
| JNE | REG, YES, OKE | 1–3 days | Yes | Yes | Wide coverage, including remote areas. |
| J&T Express | EZ, Regular | 1–3 days | Yes | Yes | Strong in Java and Sumatra. |
| SiCepat | REG, BEST | 1–3 days | Yes | Yes | BEST option for faster service. |
| AnterAja | Regular, Next Day | 1–4 days | Yes | Yes | Integrated with several marketplaces. |
| Ninja Xpress | Regular | 2–4 days | Yes | Limited | Backup for certain regions. |
| GoSend | Instant, Same Day | A few hours | No | No | Greater Jakarta, Bandung, Surabaya, and other cities where available. |
| GrabExpress | Instant, Same Day | A few hours | No | No | Backup for GoSend. |

Estimated arrival times are initial values. Actual values are taken from courier responses and updated regularly.

### 3.2 Shipping Rules

- Shipping is calculated from the nearest warehouse with available stock.
- Chargeable weight is the greater of actual weight and volumetric weight. The volumetric formula follows the applicable courier rules (typically length × width × height in cm ÷ 6000).
- Fragile electronics (laptops, cameras, monitors) use special packaging with an additional fee set by the courier.
- Free shipping applies to regular service with a minimum spend of Rp 50,000 (per PRD SHP-07). Quotas and maximum discount caps are configured in the promotion system.
- If there is more than one warehouse, the system chooses the warehouse that minimizes total shipping cost and arrival time, not just the lowest shipping fee.

### 3.3 Creating Tracking Numbers

1. The order enters status `PROCESSING` and appears in the warehouse queue.
2. The warehouse scans items and confirms completeness.
3. The system requests a tracking number from the courier API (or takes one from a pool allocated to couriers without an API).
4. The label is printed from the admin page with the tracking number and postal code.
5. Items are handed to the courier. Status changes to `SHIPPED` and the buyer is notified.

### 3.4 Courier Status Normalization

Each courier uses its own terms. The system maps raw statuses to internal statuses:

| Internal status | Example courier terms |
|---|---|
| `LABEL_CREATED` | Resi dibuat (AWB created), Order Created |
| `PICKED_UP` | Diterima kurir (received by courier), Picked Up |
| `IN_TRANSIT` | Dalam perjalanan (in transit), Transit, Sortir (sorting) |
| `OUT_FOR_DELIVERY` | Sedang diantar (being delivered), Out for Delivery |
| `DELIVERED` | Terkirim (delivered), Delivered, Diterima (received) |
| `FAILED_DELIVERY` | Gagal kirim (failed delivery), Alamat tidak ditemukan (address not found) |
| `RETURNING` | Dalam proses retur (return in progress) |
| `RETURNED_TO_SENDER` | Dikembalikan ke pengirim (returned to sender) |
| `LOST` | Hilang (lost), marked after investigation |
| `DAMAGED` | Rusak (damaged), reported by courier or recipient |

The mapping table is stored in configuration, not hardcoded, so it can be updated without deployment.

### 3.5 Tracking

- Webhooks from couriers that provide callbacks (preferred).
- Polling every 30 minutes for couriers without webhooks, within the contract's request limits.
- Buyers can track via the `/track` page or their account.
- If there is no update for 3 business days after `PICKED_UP`, the system creates a ticket for operations.

### 3.6 Instant Delivery

- Service areas are based on coordinates and partner availability.
- Only for products that can safely be delivered by motorbike (size and weight limits follow partner policy). Laptops and cameras are allowed with special packaging if the partner approves.
- The system verifies instant courier availability before showing the option at checkout.

## 4. Notifications

### 4.1 WhatsApp Business

- A WhatsApp Business account must be verified and connected through the official WhatsApp Cloud API (Meta, direct integration, no BSP).
- Provider: **WhatsApp Cloud API direct from Meta**. There is no monthly subscription and no platform fee. Cost is Meta's per-message rate by category and country (see Meta's pricing page). Meta has charged per delivered message since 1 July 2025, not per conversation. Rates for Indonesia (IDR and USD rate cards) must be checked on Meta's rate card before launch.
- Message cost depends on category: Authentication (OTP) and Utility are the cheapest. Marketing is the most expensive and needs marketing consent.
- Transactional messages (OTP, order confirmation, shipment status) use **template messages** approved by Meta.
- Promotional messages are sent only to users who gave marketing consent.
- Users can unsubscribe by replying "STOP" or through account settings.
- Cost per message is monitored and included in the operating budget.

Example templates to be approved:

| Template name | Category | Content (summary) |
|---|---|---|
| `otp_login` | Authentication | Your OTP code is {{1}}, valid for 5 minutes. Do not share this code. |
| `order_paid` | Utility | Payment for order {{1}} of {{2}} has been received. |
| `shipment_update` | Utility | Order {{1}} is {{2}}. Track it at {{3}}. |
| `payment_reminder` | Utility | Order {{1}} is awaiting payment until {{2}}. |

### 4.2 Email

- Login OTP codes are sent through the **Resend** HTTP API (`ResendOtpSender`). The sender domain must be verified in Resend with DKIM and SPF records. Secrets: `RESEND_API_KEY`, `OTP_SENDER_EMAIL` (an address on the verified domain), `OTP_SENDER_NAME`.
- Sender domain: `mail.fauki.com`, with valid SPF, DKIM, and DMARC.
- Transactional email is separated from promotional email, with a different subdomain or sender address.
- Every promotional email includes an unsubscribe link.
- Responsive email templates tested in Gmail, Outlook, and Apple Mail.

### 4.3 SMS OTP

- Used as a fallback if WhatsApp cannot be delivered.
- Six-digit OTP, valid for 5 minutes, maximum 5 attempts.

## 5. Login and Identity

- Login with email OTP (Resend) and Google Sign-In for convenience.
- Phone verification for COD is not decided yet. It is a phase 2 decision and is not part of login.
- Login with NIK (national ID number) is not required in release 1. NIK is only requested for invoices or specific needs, with explicit consent.
- Phone numbers are displayed as `+62` in the system and as `08xx` in the user interface.

## 6. Taxes

This section provides an initial framework. Final decisions must be confirmed by a tax consultant.

### 6.1 VAT (PPN)

- The VAT rate applicable when this document was written is **11%**. The rate may change under government regulation, so it is stored as configuration, not a constant in code.
- Prices shown to buyers are **tax-inclusive**. Back-calculation:
  - Tax base (DPP) = Price / 1.11
  - VAT = Price − DPP
- Rounding follows system rules. Each line item is calculated, and the order total is the sum of those lines.
- Tax on shipping fees is calculated according to the treatment set by the consultant.

### 6.2 Income Tax and Reporting

- Income tax (PPh) on online sales follows the rules for businesses selling through marketplaces or online stores. Withholding or collection by third parties (e.g., payment platforms or marketplaces) must be recorded.
- Income tax on sales by partner sellers in phase 3 is the responsibility of each seller, but the platform must support reporting as required by applicable rules.
- The finance team must ensure monthly and annual reporting obligations are met.

### 6.3 Tax Invoices

- Buyers who need an invoice with NPWP can enter the data at checkout (PRD CHK-07).
- If Nusatronik is a VAT-registered business (Pengusaha Kena Pajak, PKP), tax invoices are issued according to regulations. At this stage, invoices may be generated as PDF and stored as internal documents.
- Issuing **e-Faktur** through the DJP system requires researching an official provider (PJAP) and integration according to the latest rules.
- Invoices must contain the required data, including seller NPWP, buyer NPWP (if any), tax base, and VAT.

### 6.4 Customs and Import

If some products are imported directly by Nusatronik (not through a local authorized distributor), consider:
- Import duty, import income tax (PDRI), and rules for importing electronics.
- SDPPI (Standardization of Post and Informatics Equipment) rules for devices using radio frequencies, such as smartphones, routers, Bluetooth devices, and drones. Uncertified products must not be sold.
- TKDN (local content) rules where applicable to specific categories and government procurement.
- Indonesian-language labels according to consumer protection rules.

The legal and procurement teams must verify each product before it enters the catalog.

## 7. Consumer and Product Compliance

- **Consumer Protection Law No. 8 of 1999** is the basis for return, warranty, and product information policies.
- Product information must be clear and accurate: specifications, product origin, warranty type, and condition.
- Prices must not mislead. Strikethrough prices are used only if the regular price was reasonably in effect.
- Claims such as "best seller" or "cheapest" must be supported by data. The system stores the basis for these calculations.
- The "100% Original" label is used only if the product has a recorded proof of authenticity (see DATABASE.md `product_authenticity_checks`).
- Refund and return rules are written clearly in Indonesian and shown before payment.

## 8. Personal Data Protection

Main legal basis: **Law No. 27 of 2022 on Personal Data Protection (PDP Law)**.

### 8.1 Principles Applied

| Principle | Implementation |
|---|---|
| Legal basis for processing | Explicit consent for marketing. Transaction processing based on contract performance. |
| Purpose limitation | Data is used only for the purposes disclosed. |
| Data minimization | Only necessary data is collected. NIK is not requested except for invoices. |
| Accuracy | Users can update their data at any time. |
| Storage limitation | Retention follows the table in DATABASE.md section 20. |
| Security | Encryption, access control, and audit logs (see ARCHITECTURE.md section 8). |
| Transparency | Privacy policy in Indonesian, easy to read, and kept up to date. |
| Data subject rights | Access, correction, deletion, portability, and objection. |

### 8.2 Data Subject Rights

Users can submit requests from the account page or by email to `privasi@nusatronik.id`. Response deadlines are set by the legal team according to the PDP Law. Each request is recorded in `data_requests`.

### 8.3 Officer and Assessment

- The company must appoint a personal data protection officer (DPO) if it meets the PDP Law criteria. The legal team assesses this obligation before launch.
- A data protection impact assessment (DPIA) is performed for high-risk processing, such as profiling for recommendations.
- Records of processing activities are maintained and updated.

### 8.4 Data Breach Incidents

- A written incident response plan with clear roles.
- Notification to affected data subjects and the supervisory authority within the deadline required by the PDP Law. The legal team determines the form and content of notifications.
- Incident simulations are conducted every 6 months.

### 8.5 Cross-Border Data Transfer

- Customer data is stored in the Jakarta region (see ARCHITECTURE.md ADR-005).
- If third-party services process data abroad (e.g., Sentry, GA4, or SES), a data processing agreement (DPA) must be signed and the transfer recorded according to the PDP Law.
- Card data is never stored in Nusatronik systems.

### 8.6 Cookies and Tracking

- A cookie consent banner is shown on the first visit.
- Functional cookies (cart, language, session) do not require consent.
- Analytics and marketing cookies are activated only after consent.
- Users can change their choices at any time from the footer.

## 9. Electronic Transactions and Cybersecurity

### 9.1 ITE Law

- **Law No. 11 of 2008 on Electronic Information and Transactions (ITE Law)** and its amendments (Law No. 1 of 2024) form the basis for electronic transactions.
- Electronic systems must be reliable, secure, and accountable. Audit trails and electronic signatures should be available where needed (e.g., for certain contracts).
- Prohibited content (e.g., fraud, hate speech, or content violating decency) must be moderated, especially in reviews and tickets.

### 9.2 PSE (Electronic System Operator)

- E-commerce platforms must register as a **Private Scope Electronic System Operator (PSE Lingkup Privat)** with the Ministry of Communication and Digital Affairs (Komdigi) before public launch.
- PSE registration is completed through the official Komdigi system with company data, server location, and contact person details.
- After registration, the system must comply with takedown requests and other applicable obligations.
- PSE status verification is included in the release checklist.

### 9.3 Digital Consumer Protection

- The system must inform consumers about any additional fees before payment.
- Cancellation and returns follow the rules published on the site.
- Consumer complaints have an official channel, including access to reporting to consumer protection agencies and dispute resolution options.

### 9.4 Anti Online Gambling and Prohibited Content

- The platform must not be used to promote or transact online gambling, illegal online lending, or prohibited products.
- The system filters specific keywords and monitors reviews and tickets.
- Partner sellers in phase 3 must agree to content and product policies.

## 10. Other Sector Regulations

| Topic | Regulation | Impact |
|---|---|---|
| Electronic safety | SNI and SDPPI | Certification of electronic products, especially wireless devices. |
| Energy standards | Energy efficiency labels (where applicable) | Information on products such as refrigerators and air conditioners. |
| Warranty | Manufacturer and distributor policies | Official warranty is only offered if a distribution agreement exists. |
| Environment | E-waste management | A take-back program for old devices may be a later phase feature. |
| Employment | Job Creation Law and its regulations | Relevant to partner couriers and warehouse staff. |
| Warehouse locations | Business licensing (OSS-RBA) | Warehouses and physical stores must have licenses matching their KBLI classification. |

## 11. Business Licensing

Documents to prepare before launch:
- NIB (Business Identification Number) via OSS.
- Company NPWP and NPWP of management.
- Deed of establishment and Ministry of Law and Human Rights approval.
- Membership certificates of relevant bodies (if any).
- Distribution permits or product certifications for each category.
- PSE registration with Komdigi.
- Special activity permits (e.g., a warehouse storing hazardous materials such as large quantities of lithium batteries).

## 12. Legal Documents Shown on the Site

| Document | Location | Notes |
|---|---|---|
| Terms and Conditions | Footer, checkout | Must be accepted at checkout. |
| Privacy Policy | Footer, data forms | Per PDP Law. |
| Cookie Policy | Footer, banner | Cookie choices. |
| Return and Refund Policy | Help pages, checkout | Explains conditions and process. |
| Warranty Policy | Product pages | Warranty type per product. |
| Shipping Policy | Help pages | Couriers, estimates, and fees. |
| Payment Policy | Help pages | Methods, deadlines, and security. |
| Company Information | Footer | Legal entity name, address, NPWP, PSE number, contact. |

## 13. Customer Contact

- WhatsApp Business: official number with displayed operating hours.
- Email: `halo@nusatronik.id` (general), `privasi@nusatronik.id` (personal data), `legal@nusatronik.id` (legal).
- Phone: number with a Jakarta area code, operating hours 08.00–21.00 WIB.
- 24/7 service for orders and payments through digital channels.

## 14. Pre-Production Integration Checklist

- [ ] Payment gateway contract signed and production account active.
- [ ] All payment methods tested in sandbox and production (small test transactions during soft launch).
- [ ] Payment webhook signatures verified.
- [ ] Courier contracts signed and production rates loaded.
- [ ] Courier status mapping tested with real data.
- [ ] R2 bucket credentials, CORS, and public CDN domain verified.
- [ ] Media upload limits, WebP variant generation, and deletion protection tested.
- [ ] Import template, dry-run, error report, and idempotent rerun tested with the initial catalog.
- [ ] WhatsApp Business account verified and templates approved.
- [ ] Email domain (SPF, DKIM, DMARC) valid.
- [ ] PSE registration with Komdigi completed.
- [ ] NIB, NPWP, and business licenses complete.
- [ ] VAT rate and tax treatment confirmed by a consultant.
- [ ] Privacy policy, terms and conditions, and return policy reviewed by the legal team.
- [ ] Products sold have the required certifications.
- [ ] DPAs signed with all third-party data processors.
- [ ] Incident response plan tested.

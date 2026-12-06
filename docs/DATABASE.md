# Database Schema — Nusatronik

Version: 1.1 · Database: PostgreSQL 16 · ORM: Prisma

## 1. Conventions

- **Table names:** snake_case, plural (`orders`, `order_items`).
- **Primary key:** `id` of type `UUID` v7 (time-ordered, index-friendly).
- **Timestamps:** `created_at` and `updated_at` as `TIMESTAMPTZ`, stored in UTC. Display uses `Asia/Jakarta`.
- **Soft delete:** `deleted_at` column on catalog and user entities. Transaction entities are never deleted, only cancelled.
- **Money:** `BIGINT` in Rupiah. No `FLOAT` or `NUMERIC` for monetary values.
- **Weight:** `INTEGER` in grams.
- **Status:** `TEXT` with a `CHECK` constraint or PostgreSQL enum. Allowed values are documented in each section.
- **JSON data:** `JSONB` only for flexible specification attributes and snapshots. JSONB search is indexed with GIN.
- **Concurrency:** transactional tables store `version INTEGER` for optimistic locking.

## 2. Relationship Diagram (Summary)

```
users ─┬─< addresses
       ├─< carts ─< cart_items >─ variants
       ├─< orders ─┬─< order_items >─ variants
       │           ├─< payments ─< payment_events
       │           ├─< shipments ─< shipment_events
       │           └─< order_status_history
       ├─< reviews >─ variants
       ├─< wishlists ─< wishlist_items >─ products
       ├─< tickets ─< ticket_messages
       ├─< consents
       └─< data_requests

products ─┬─< variants ─┬─< stock_levels >─ warehouses
          │             ├─< stock_movements
          │             └─< stock_reservations
          ├─< product_images >─ media_assets
          ├─< product_attributes
          └─>< product_categories >─ categories

media_assets ─┬─< media_variants
              └─< media_usages

import_jobs ─< import_job_errors

promotions ─┬─< promotion_products >─ products
            └─< vouchers ─< voucher_redemptions >─ orders
```

## 3. Identity and Access

### 3.1 `users`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| email | CITEXT | Unique when set, partial index `WHERE deleted_at IS NULL`. |
| phone | VARCHAR(16) | E.164 format (`+628...`). Unique when set. |
| password_hash | TEXT | Argon2id. Nullable for accounts using only OTP or Google. |
| full_name | VARCHAR(120) | |
| birth_date | DATE | Optional. |
| avatar_url | TEXT | CDN URL. |
| avatar_media_id | UUID | FK media_assets, nullable. Set when the profile photo comes from the media library. |
| status | VARCHAR(20) | `ACTIVE`, `SUSPENDED`, `DELETION_REQUESTED`, `DELETED`. |
| email_verified_at | TIMESTAMPTZ | |
| phone_verified_at | TIMESTAMPTZ | |
| last_login_at | TIMESTAMPTZ | |
| is_guest | BOOLEAN | Account created automatically from guest checkout, then claimed. |
| marketing_opt_in | BOOLEAN | Summary from `consents`, for fast lookup. |
| created_at, updated_at, deleted_at | TIMESTAMPTZ | |

Indexes: `UNIQUE (lower(email)) WHERE deleted_at IS NULL`, `UNIQUE (phone) WHERE deleted_at IS NULL`.

### 3.2 `sessions`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK users |
| refresh_token_hash | TEXT | SHA-256 hash of the refresh token. |
| device_name | VARCHAR(120) | |
| ip_address | INET | Deleted after 90 days for privacy. |
| user_agent | TEXT | |
| family_id | UUID | For refresh token reuse detection. |
| expires_at | TIMESTAMPTZ | |
| revoked_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

### 3.3 `otp_codes`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| target | VARCHAR(255) | Phone number or email. |
| channel | VARCHAR(10) | `WHATSAPP`, `SMS`, `EMAIL`. |
| code_hash | TEXT | The raw code is never stored. |
| purpose | VARCHAR(20) | `LOGIN`, `REGISTER`, `RESET`, `VERIFY`. |
| attempts | SMALLINT | Maximum 5. |
| expires_at | TIMESTAMPTZ | 5 minutes. |
| consumed_at | TIMESTAMPTZ | |

### 3.4 `roles`, `permissions`, `role_permissions`, `user_roles`

- `roles`: `id`, `code` (`SUPER_ADMIN`, `CATALOG_ADMIN`, `ORDER_ADMIN`, `PROMO_ADMIN`, `CS_AGENT`, `FINANCE`, `CUSTOMER`), `name`.
- `permissions`: `id`, `code` (e.g., `product.write`, `order.cancel`, `refund.approve`).
- `role_permissions`: pairs of `role_id`, `permission_id`.
- `user_roles`: `user_id`, `role_id`, `granted_by`, `granted_at`. Admin role changes must be recorded in `audit_logs`.

## 4. Addresses

### 4.1 `addresses`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK users, nullable for guests |
| order_id | UUID | Snapshot at checkout (see `order_addresses`) |
| label | VARCHAR(40) | "Home", "Office" (or Indonesian: "Rumah", "Kantor"). |
| recipient_name | VARCHAR(120) | |
| phone | VARCHAR(16) | |
| province_id | INTEGER | FK `regions` |
| city_id | INTEGER | FK `regions` |
| district_id | INTEGER | FK `regions` (kecamatan / district) |
| village_id | INTEGER | FK `regions` (kelurahan / village), optional |
| postal_code | CHAR(5) | |
| street_address | TEXT | |
| detail | VARCHAR(200) | Landmark, house number, block. |
| latitude, longitude | NUMERIC(9,6) | Optional, for courier estimates. |
| is_default | BOOLEAN | Maximum one per user. |
| created_at, updated_at, deleted_at | TIMESTAMPTZ | |

Limit: maximum 10 active addresses per user (checked in the service layer and a partial index).

### 4.2 `regions`

Indonesian administrative region data (provinces, regencies/cities, districts, villages) from the official Ministry of Home Affairs source. Used for autocomplete and postal code validation.

| Column | Type |
|---|---|
| id | INTEGER PK |
| parent_id | INTEGER FK regions (nullable) |
| level | SMALLINT (1 province, 2 regency/city, 3 district, 4 village) |
| code | VARCHAR(10) unique (Ministry of Home Affairs code) |
| name | VARCHAR(120) |

Indexes: `(level, name)` and `(parent_id)`.

### 4.3 `postal_codes`

| Column | Type |
|---|---|
| district_id | INTEGER FK regions |
| postal_code | CHAR(5) |
| PK | (district_id, postal_code) |

One district can have several postal codes. Postal codes are used to calculate shipping and delivery zones.

## 5. Catalog

### 5.1 `brands`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(120) | Unique. |
| slug | VARCHAR(140) | Unique, for URLs. |
| logo_url | TEXT | |
| is_official_distributor | BOOLEAN | Basis for the official warranty label. |

### 5.2 `categories`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| parent_id | UUID | FK categories, nullable |
| name | VARCHAR(120) | Examples: Laptop, Smartphone, Audio, Wearable, Smart Home, Gaming, Camera, Accessories. |
| slug | VARCHAR(140) | Unique. |
| icon_url | TEXT | Round image on the homepage. |
| sort_order | INTEGER | |
| is_visible | BOOLEAN | |
| filter_schema | JSONB | List of filter attributes relevant to this category (see 5.6). |

Hierarchy up to three levels: category → subcategory → sub-subcategory. Example: Laptop → Gaming Laptop → Laptop RTX 4060.

### 5.3 `products`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| brand_id | UUID | FK brands |
| name | VARCHAR(255) | |
| slug | VARCHAR(280) | Unique. |
| tagline | VARCHAR(160) | Shown on product cards. |
| description | TEXT | Limited Markdown. |
| status | VARCHAR(20) | `DRAFT`, `ACTIVE`, `INACTIVE`, `ARCHIVED`. |
| warranty_type | VARCHAR(20) | `OFFICIAL`, `INTERNATIONAL`, `STORE`, `NONE`. |
| warranty_months | SMALLINT | |
| is_original_verified | BOOLEAN | Passed authenticity audit (see 5.8). |
| condition | VARCHAR(10) | `NEW`, `REFURB`. Release 1 uses only `NEW`. |
| search_keywords | TEXT[] | Synonyms and additional keywords. |
| published_at | TIMESTAMPTZ | |
| created_at, updated_at, deleted_at | TIMESTAMPTZ | |

Indexes: `(status, published_at DESC)`, `(brand_id)`, GIN on `search_keywords`.

### 5.4 `variants`

Each combination of options (color, capacity) is one SKU.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| product_id | UUID | FK products |
| sku | VARCHAR(64) | Unique, used by warehouses and integrations. |
| barcode | VARCHAR(32) | EAN or UPC, optional. |
| option_values | JSONB | Example: `{"color":"Black","storage":"512 GB"}` |
| price | BIGINT | Regular price in Rupiah. |
| compare_at_price | BIGINT | Strikethrough price, optional. Must be greater than `price`. |
| weight_grams | INTEGER | Weight for shipping. |
| length_mm, width_mm, height_mm | INTEGER | Dimensions for volumetric shipping. |
| min_order_qty | SMALLINT | Default 1. |
| max_order_qty | SMALLINT | Purchase limit per account. |
| is_active | BOOLEAN | |
| version | INTEGER | Optimistic locking. |
| created_at, updated_at | TIMESTAMPTZ | |

Rules:
- `price >= 0`, and `compare_at_price > price` when set (CHECK constraint).
- Price changes are recorded in `price_history`.

### 5.5 `product_images`

| Column | Type |
|---|---|
| id | UUID PK |
| product_id | UUID FK |
| variant_id | UUID FK, nullable (variant-specific image) |
| media_id | UUID FK media_assets, nullable. Null means an external URL. |
| url | TEXT. The public CDN URL. |
| alt_text | VARCHAR(255) |
| width, height | INTEGER |
| sort_order | SMALLINT |
| is_primary | BOOLEAN |

`media_id` links the image to the media library so usage, deletion protection, and orphan cleanup work. External URLs remain allowed only as an import fallback; new product images must use the media library.

### 5.6 `product_attributes`

Structured specification attributes, used for spec tables and filters.

| Column | Type | Notes |
|---|---|---|
| product_id | UUID | FK |
| attribute_key | VARCHAR(60) | Examples: `ram_gb`, `storage_gb`, `processor`, `battery_mah`, `screen_inch`. |
| value_text | TEXT | |
| value_number | NUMERIC(12,3) | For range filters. |
| unit | VARCHAR(20) | |
| PK | (product_id, attribute_key) | |

Attributes are defined globally in `attribute_definitions` (key, Indonesian label, type, unit, whether filterable). Example labels: `ram_gb` → "RAM", `battery_mah` → "Kapasitas Baterai" (Battery Capacity).

### 5.7 `product_categories`

Many-to-many relation. A product can belong to multiple categories (e.g., earbuds in both Audio and Wearable). An `is_primary` column determines the breadcrumb.

### 5.8 `product_authenticity_checks`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| variant_id | UUID | FK |
| supplier_id | UUID | FK suppliers |
| check_type | VARCHAR(30) | `INBOUND_SERIAL`, `DISTRIBUTOR_LETTER`, `SAMPLE_TEST`. |
| result | VARCHAR(10) | `PASS`, `FAIL`, `PENDING`. |
| evidence_url | TEXT | Documents or photos, stored privately. |
| checked_by | UUID | FK users |
| checked_at | TIMESTAMPTZ | |

A product can be marked `is_original_verified = true` only if it has at least one `PASS` result.

### 5.9 `media_assets`, `media_variants`, `media_usages`

Planned for Phase 0.5. The media library is the source of truth for uploaded files. Public image columns across the schema (`brands.logo_url`, `categories.icon_url`, `product_images.url`, `review_media.url`, `users.avatar_url`, and banner image URLs) store the public CDN URL. When an image comes from the media library, a usage row links it to the entity that owns it.

#### `media_assets`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| storage_key | TEXT | Unique object key in R2, for example `products/SKU-001/01.jpg`. Never reused. |
| public_url | TEXT | Base CDN URL. Immutable cache headers. |
| mime_type | VARCHAR(100) | `image/jpeg`, `image/png`, or `image/webp`. |
| size_bytes | BIGINT | |
| width, height | INTEGER | Original dimensions. |
| checksum | VARCHAR(64) | SHA-256, used to detect duplicates. |
| status | VARCHAR(20) | `UNASSIGNED`, `ATTACHED`, `DELETED`. |
| uploaded_by | UUID | FK users, nullable for CLI/system uploads. |
| created_at, deleted_at | TIMESTAMPTZ | |

#### `media_variants`

| Column | Type | Notes |
|---|---|---|
| media_id | UUID | FK media_assets, part of PK. |
| label | VARCHAR(20) | `THUMB` (400 px), `CARD` (800 px), `FULL` (1600 px). Part of PK. |
| storage_key | TEXT | Unique object key for the variant. |
| public_url | TEXT | CDN URL. |
| width, height | INTEGER | |
| format | VARCHAR(10) | `webp` for generated variants. |
| size_bytes | BIGINT | |

#### `media_usages`

| Column | Type | Notes |
|---|---|---|
| media_id | UUID | FK media_assets. |
| entity_type | VARCHAR(30) | `PRODUCT_IMAGE`, `BRAND_LOGO`, `CATEGORY_ICON`, `BANNER`, `REVIEW_MEDIA`, `RETURN_EVIDENCE`, `TICKET_ATTACHMENT`, `PROFILE_PHOTO`. |
| entity_id | UUID | ID of the owning row. |
| created_at | TIMESTAMPTZ | |

Unique: `(media_id, entity_type, entity_id)`. A media asset with a usage cannot be deleted. Unassigned assets older than 30 days are removed by the orphan cleanup job.

Rules:
- Upload keys use a stable convention: `products/{sku}/{index}.{ext}`, `categories/{slug}/icon.{ext}`, `banners/{id}/{label}.{ext}`, `reviews/{review_id}/{index}.{ext}`, and `returns/{return_id}/{index}.{ext}`.
- Admin uploads are validated for MIME and magic bytes, size limits (10 MB), dimensions (minimum 1200 px on the long edge), and per-file limits. EXIF metadata is stripped unless explicitly required.
- Customer uploads use presigned URLs with a 5 MB per-file limit and the same MIME/dimension policy, rate limited per user and use case (profile, review, or return).
- Every attachment creates a `media_usages` row. `product_images`, `review_media`, and `users.avatar_media_id` additionally store `media_id` for direct queries and deletes.

### 5.10 `import_jobs` and `import_job_errors`

Planned for Sprint 1. These tables are owned by the `import` module. They are grouped here because the first workflow is product import; stock import reuses them in Sprint 3.

Bulk catalog imports run as jobs so a large file never blocks an HTTP request and every row can be reported.

#### `import_jobs`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| type | VARCHAR(30) | `PRODUCT_IMPORT` (Sprint 1) and `STOCK_IMPORT` (Sprint 3). |
| status | VARCHAR(20) | `QUEUED`, `VALIDATING`, `IMPORTING`, `COMPLETED`, `PARTIAL`, `FAILED`. |
| source_key | TEXT | R2 key of the uploaded CSV/XLSX. |
| report_key | TEXT | R2 key of the downloadable CSV error report, nullable until ready. |
| total_rows | INTEGER | |
| success_rows | INTEGER | |
| error_rows | INTEGER | |
| options | JSONB | `mode` (`validate` or `commit`), `atomic` (boolean), template version. |
| created_by | UUID | FK users. |
| created_at, started_at, finished_at | TIMESTAMPTZ | |
| error_message | TEXT | Filled when the whole job fails. |

#### `import_job_errors`

| Column | Type | Notes |
|---|---|---|
| id | BIGSERIAL | PK |
| job_id | UUID | FK import_jobs. |
| row_number | INTEGER | Sheet row, starting at the first data row. |
| column_name | VARCHAR(80) | Empty for row-level errors. |
| error_code | VARCHAR(40) | Stable code for UI and tests. |
| message | TEXT | Human-readable message in Indonesian. |
| raw_value | TEXT | Original cell value, truncated if needed. |

Rules:
- Template v1 has `Products`, `Variants`, and `Images` sheets. Products are keyed by `product_slug`; variants by `sku`; images reference `media_key` values from the media manifest. A `media_key` is the `media_assets.storage_key` value, for example `products/SKU-001/01.jpg`.
- Validation is always available as a dry run. Commit mode applies valid rows and returns the remaining errors; `atomic=true` rolls back the whole job on the first failure.
- Limits: 10 MB per file and 5,000 rows per job. Larger loads use a CLI batch that creates multiple jobs.
- Source files and reports are stored in R2 and retained for 30 days. Job metadata is retained for 1 year for audit.

## 6. Inventory

### 6.1 `warehouses`

| Column | Type |
|---|---|
| id | UUID PK |
| code | VARCHAR(20) unique (e.g., `JKT-01`, `SBY-01`) |
| name | VARCHAR(120) |
| province_id, city_id | INTEGER FK regions |
| postal_code | CHAR(5) |
| latitude, longitude | NUMERIC(9,6) |
| is_active | BOOLEAN |

### 6.2 `stock_levels`

| Column | Type | Notes |
|---|---|---|
| variant_id | UUID | FK |
| warehouse_id | UUID | FK |
| on_hand | INTEGER | Physical stock. |
| reserved | INTEGER | Quantity currently reserved. Updated inside transactions. |
| safety_stock | INTEGER | Low-stock threshold. |
| version | INTEGER | |
| updated_at | TIMESTAMPTZ | |
| PK | (variant_id, warehouse_id) | |

Required CHECK constraints:
- `on_hand >= 0`
- `reserved >= 0`
- `reserved <= on_hand`

These rules are the last line of defense against overselling. The application layer and Redis must not be the only guards.

### 6.3 `stock_reservations`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK orders |
| variant_id | UUID | FK |
| warehouse_id | UUID | FK |
| quantity | INTEGER | > 0 |
| status | VARCHAR(20) | `HELD`, `COMMITTED`, `RELEASED`, `EXPIRED` |
| expires_at | TIMESTAMPTZ | When the reservation is automatically released. |
| created_at, updated_at | TIMESTAMPTZ | |

Indexes: `(status, expires_at)` for the expiry job, `(order_id)`.

### 6.4 `stock_movements`

An append-only ledger that is never updated.

| Column | Type | Notes |
|---|---|---|
| id | BIGSERIAL | PK |
| variant_id | UUID | FK |
| warehouse_id | UUID | FK |
| movement_type | VARCHAR(20) | `INBOUND`, `OUTBOUND`, `ADJUSTMENT`, `RESERVE`, `RELEASE`, `COMMIT`, `RETURN`, `DAMAGED`. |
| quantity_delta | INTEGER | Positive or negative. |
| reference_type | VARCHAR(30) | `ORDER`, `PO`, `RETURN`, `MANUAL`. |
| reference_id | UUID | |
| reason | TEXT | Required for `ADJUSTMENT`. |
| created_by | UUID | FK users, nullable for system actions. |
| created_at | TIMESTAMPTZ | |

`on_hand` and `reserved` must be reconstructable from this ledger. A daily reconciliation job compares both and records differences.

### 6.5 `purchase_orders` and `suppliers`

Used for incoming stock from distributors or importers.

- `suppliers`: `id`, `name`, `npwp`, `is_authorized_distributor`, `contact`.
- `purchase_orders`: `id`, `supplier_id`, `warehouse_id`, `status` (`DRAFT`, `SENT`, `PARTIAL`, `RECEIVED`, `CLOSED`), `expected_at`, `received_at`.
- `purchase_order_items`: `po_id`, `variant_id`, `qty_ordered`, `qty_received`, `unit_cost`.

## 7. Cart

### 7.1 `carts`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK users, nullable |
| guest_token_hash | TEXT | For guests. Unique when set. |
| status | VARCHAR(20) | `ACTIVE`, `CONVERTED`, `ABANDONED`. |
| applied_voucher_codes | TEXT[] | Maximum 2 (one store, one shipping). |
| last_activity_at | TIMESTAMPTZ | |
| created_at, updated_at | TIMESTAMPTZ | |

When a guest logs in, the guest cart is merged into the user's cart. If the variant is the same, quantities are added and capped at `max_order_qty`.

### 7.2 `cart_items`

| Column | Type |
|---|---|
| id | UUID PK |
| cart_id | UUID FK |
| variant_id | UUID FK |
| quantity | SMALLINT |
| selected | BOOLEAN |
| price_snapshot | BIGINT (price when added, only for showing price changes) |
| added_at | TIMESTAMPTZ |

Unique: `(cart_id, variant_id)`.

The price used at checkout is always re-read from `variants.price`, never from `price_snapshot`.

## 8. Wishlist

### 8.1 `wishlists` and `wishlist_items`

- `wishlists`: `id`, `user_id` (unique), `created_at`.
- `wishlist_items`: `wishlist_id`, `product_id`, `added_at`, `price_at_add`. PK `(wishlist_id, product_id)`.

Used for price drop notifications (P1) by comparing `price_at_add` with the current price.

## 9. Promotions

### 9.1 `promotions`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| type | VARCHAR(20) | `FLASH_SALE`, `CAMPAIGN`, `BANNER_SECTION`. |
| name | VARCHAR(160) | |
| starts_at, ends_at | TIMESTAMPTZ | Validated: `ends_at > starts_at`. |
| per_account_limit | SMALLINT | Purchase limit per account within the promotion. |
| status | VARCHAR(20) | `SCHEDULED`, `LIVE`, `ENDED`, `CANCELLED`. |
| created_by | UUID | FK users |

### 9.2 `promotion_products`

| Column | Type | Notes |
|---|---|---|
| promotion_id | UUID | FK |
| variant_id | UUID | FK |
| promo_price | BIGINT | Special promotion price. |
| promo_stock | INTEGER | Stock quota for the promotion. Taken from `stock_levels` when live. |
| sold_count | INTEGER | Updated from paid orders. |
| PK | (promotion_id, variant_id) | |

Rule: `promo_price < variants.price`. The promotion quota cannot exceed available stock.

### 9.3 `vouchers`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| code | VARCHAR(32) | Unique, uppercase. |
| kind | VARCHAR(20) | `PERCENT`, `FIXED`, `SHIPPING`, `REFERRAL`. |
| value | INTEGER | Percentage (0–100) or Rupiah. |
| max_discount | BIGINT | Discount cap for percentage or shipping types. |
| min_spend | BIGINT | |
| applies_to | VARCHAR(20) | `ALL`, `CATEGORY`, `BRAND`, `PRODUCT`. |
| applies_to_ids | UUID[] | |
| starts_at, ends_at | TIMESTAMPTZ | |
| total_quota | INTEGER | Null means unlimited. |
| per_user_limit | SMALLINT | |
| is_stackable | BOOLEAN | Default false. |
| status | VARCHAR(20) | `ACTIVE`, `PAUSED`, `EXPIRED`. |

### 9.4 `voucher_redemptions`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| voucher_id | UUID | FK |
| user_id | UUID | FK |
| order_id | UUID | FK, unique so one voucher is used once per order |
| discount_amount | BIGINT | |
| status | VARCHAR(20) | `RESERVED`, `CONSUMED`, `RELEASED` |
| created_at | TIMESTAMPTZ | |

Voucher quota is protected with `UPDATE vouchers SET used_count = used_count + 1 WHERE id = $1 AND used_count < total_quota` inside a transaction.

### 9.5 `referrals`

- `referral_codes`: `user_id` (unique), `code` (unique), `created_at`.
- `referral_events`: `referrer_id`, `referee_id`, `order_id`, `status` (`PENDING`, `QUALIFIED`, `REWARDED`, `REJECTED`), `reward_voucher_id`.

A referral counts as successful after the new user's first order reaches `DELIVERED` and passes the return window.

## 10. Orders

### 10.1 `orders`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| order_number | VARCHAR(20) | Unique, human-readable (e.g., `NS-260412-A7K3Q`). |
| user_id | UUID | FK users, nullable for guests. |
| guest_email | CITEXT | For guests. |
| guest_phone | VARCHAR(16) | For guests. |
| status | VARCHAR(30) | See 10.4. |
| payment_status | VARCHAR(20) | `UNPAID`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`, `FAILED`. |
| fulfillment_status | VARCHAR(20) | `UNFULFILLED`, `PACKING`, `SHIPPED`, `DELIVERED`, `RETURNED`. |
| subtotal | BIGINT | Before discounts and shipping. |
| discount_total | BIGINT | |
| shipping_fee | BIGINT | |
| shipping_discount | BIGINT | |
| service_fee | BIGINT | Service fee, if any. |
| tax_total | BIGINT | 11% VAT (PPN) from the tax base (see INTEGRATIONS_ID.md section 6). |
| grand_total | BIGINT | |
| currency | CHAR(3) | Always `IDR`. |
| payment_method | VARCHAR(30) | |
| customer_note | VARCHAR(200) | |
| invoice_npwp | VARCHAR(20) | Optional. |
| invoice_company_name | VARCHAR(160) | Optional. |
| idempotency_key | VARCHAR(64) | Unique per user. |
| expires_at | TIMESTAMPTZ | Payment deadline. |
| paid_at | TIMESTAMPTZ | |
| cancelled_at | TIMESTAMPTZ | |
| cancel_reason | VARCHAR(60) | |
| version | INTEGER | Optimistic locking. |
| created_at, updated_at | TIMESTAMPTZ | |

Indexes: `UNIQUE (order_number)`, `UNIQUE (user_id, idempotency_key)`, `(user_id, created_at DESC)`, `(status, expires_at)`.

CHECK: `grand_total = subtotal - discount_total + shipping_fee - shipping_discount + service_fee + tax_total`. The application must enforce this rule too.

### 10.2 `order_items`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK |
| variant_id | UUID | FK (for relations only, not a display source) |
| sku | VARCHAR(64) | Snapshot. |
| product_name | VARCHAR(255) | Snapshot. |
| variant_label | VARCHAR(160) | Snapshot. |
| image_url | TEXT | Snapshot. |
| unit_price | BIGINT | Snapshot of the price at checkout. |
| quantity | SMALLINT | |
| discount_amount | BIGINT | Discount per line. |
| tax_amount | BIGINT | |
| line_total | BIGINT | |
| warranty_type | VARCHAR(20) | Snapshot. |
| warranty_months | SMALLINT | Snapshot. |
| fulfilled_qty | INTEGER | |

Snapshot data keeps invoices, warranties, and history accurate even if the product changes later.

### 10.3 `order_addresses`

- `order_id`, `type` (`SHIPPING`, `BILLING`), and all address columns from `addresses` as a snapshot.

### 10.4 Order Status

Main order status (`orders.status`):

| Status | Meaning | Next transitions |
|---|---|---|
| `PENDING_PAYMENT` | Awaiting payment. | `PAID`, `EXPIRED`, `CANCELLED` |
| `PAID` | Payment confirmed. | `PROCESSING`, `CANCELLED` (with refund) |
| `PROCESSING` | Being packed in the warehouse. | `SHIPPED`, `CANCELLED` (with refund) |
| `SHIPPED` | Handed to the courier. | `DELIVERED`, `RETURN_REQUESTED` |
| `DELIVERED` | Received by the buyer. | `COMPLETED`, `RETURN_REQUESTED` |
| `COMPLETED` | Return window passed or confirmed by buyer. | (final) |
| `RETURN_REQUESTED` | Return requested. | `RETURN_APPROVED`, `RETURN_REJECTED` |
| `RETURN_APPROVED` | Return approved, item on its way back. | `RETURNED` |
| `RETURNED` | Item received back and inspected. | `REFUNDED` |
| `REFUNDED` | Money returned. | (final) |
| `CANCELLED` | Cancelled. | (final) |
| `EXPIRED` | Payment not made in time. | (final) |

Every status change is recorded in `order_status_history` (`order_id`, `from_status`, `to_status`, `actor_type`, `actor_id`, `note`, `created_at`). Transitions not listed above are rejected by the service.

## 11. Payments

### 11.1 `payments`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK |
| provider | VARCHAR(20) | `MIDTRANS`, `XENDIT`, `DOKU`, `MANUAL`. |
| provider_transaction_id | VARCHAR(100) | Unique per provider. |
| method | VARCHAR(30) | `QRIS`, `GOPAY`, `OVO`, `DANA`, `SHOPEEPAY`, `VA_BCA`, `VA_MANDIRI`, `VA_BNI`, `VA_BRI`, `VA_PERMATA`, `VA_CIMB`, `CARD`, `PAYLATER_AKULAKU`, `PAYLATER_KREDIVO`, `PAYLATER_SPAYLATER`, `COD`, `BANK_TRANSFER_MANUAL`. |
| status | VARCHAR(20) | `PENDING`, `SUCCEEDED`, `FAILED`, `EXPIRED`, `CANCELLED`. |
| amount | BIGINT | In Rupiah. |
| fee_amount | BIGINT | Gateway fee. |
| currency | CHAR(3) | `IDR`. |
| instructions | JSONB | VA number, QR URL, e-wallet deeplink. |
| expires_at | TIMESTAMPTZ | |
| paid_at | TIMESTAMPTZ | |
| raw_last_event | JSONB | For debugging only, with sensitive data masked. |
| created_at, updated_at | TIMESTAMPTZ | |

Indexes: `UNIQUE (provider, provider_transaction_id)`, `(order_id)`, `(status, expires_at)`.

### 11.2 `payment_events`

Stores every incoming webhook for idempotency and audit.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| provider | VARCHAR(20) | |
| event_id | VARCHAR(120) | ID from the provider. |
| payment_id | UUID | FK, nullable if not yet linked. |
| event_type | VARCHAR(40) | |
| signature_valid | BOOLEAN | |
| payload | JSONB | |
| processed_at | TIMESTAMPTZ | |
| received_at | TIMESTAMPTZ | |

Unique: `(provider, event_id)`. A webhook with an existing event_id is answered with 200 immediately without reprocessing.

### 11.3 `refunds`

| Column | Type |
|---|---|
| id | UUID PK |
| payment_id | UUID FK |
| order_id | UUID FK |
| amount | BIGINT |
| reason | VARCHAR(60) |
| status | VARCHAR(20) (`REQUESTED`, `APPROVED`, `PROCESSING`, `SUCCEEDED`, `FAILED`) |
| destination | VARCHAR(20) (`ORIGINAL_METHOD`, `WALLET`, `BANK_ACCOUNT`) |
| bank_account_id | UUID FK, nullable |
| provider_refund_id | VARCHAR(100) |
| approved_by | UUID FK users |
| created_at, updated_at | TIMESTAMPTZ |

Refunds above a set amount require approval from two people (maker-checker).

### 11.4 `settlements`

Daily reconciliation between internal records and gateway reports.

- `settlement_batches`: `id`, `provider`, `period_date`, `total_gross`, `total_fee`, `total_net`, `status`.
- `settlement_items`: `batch_id`, `payment_id`, `gross`, `fee`, `net`, `match_status` (`MATCHED`, `MISSING_INTERNAL`, `MISSING_PROVIDER`, `AMOUNT_MISMATCH`).

## 12. Shipping

### 12.1 `shipping_zones` and `shipping_rates`

- `shipping_zones`: `id`, `name` (e.g., "Jabodetabek", "Java", "Outside Java", "Eastern Indonesia"), `province_ids` (INTEGER[]).
- `shipping_rates`: `courier_code`, `service_code`, `zone_id`, `base_weight_grams`, `base_price`, `per_kg_price`, `estimated_days_min`, `estimated_days_max`, `is_active`.

Initial rates can be loaded from official courier rates or contracts. The system also supports fetching live rates from courier APIs.

### 12.2 `couriers`

- `id`, `code` (`JNE`, `JNT`, `SICEPAT`, `ANTERAJA`, `NINJA`, `GOSEND`, `GRABEXPRESS`), `name`, `supports_cod`, `supports_insurance`, `is_instant`, `is_active`.

### 12.3 `shipments`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK |
| warehouse_id | UUID | FK |
| courier_code | VARCHAR(20) | FK couriers |
| service_code | VARCHAR(30) | |
| awb_number | VARCHAR(40) | Tracking number. Unique per courier. |
| status | VARCHAR(30) | Normalized internal status. |
| courier_status_raw | VARCHAR(80) | Original status from the courier. |
| weight_grams | INTEGER | Chargeable weight (greater of actual and volumetric). |
| shipping_fee | BIGINT | |
| insurance_fee | BIGINT | |
| cod_amount | BIGINT | If COD. |
| shipped_at | TIMESTAMPTZ | |
| delivered_at | TIMESTAMPTZ | |
| created_at, updated_at | TIMESTAMPTZ | |

Internal statuses: `LABEL_CREATED`, `PICKED_UP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED_DELIVERY`, `RETURNING`, `RETURNED_TO_SENDER`, `LOST`, `DAMAGED`.

### 12.4 `shipment_events`

- `id`, `shipment_id`, `status`, `courier_status_raw`, `location`, `occurred_at`, `received_at`, `raw_payload` (JSONB).
- Unique: `(shipment_id, courier_status_raw, occurred_at)` to prevent duplicates from polling and webhooks.

### 12.5 `shipment_items`

For orders with multiple packages (PRD SHP-06): links `shipment_id` with `order_item_id` and `quantity`.

## 13. Reviews

### 13.1 `reviews`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK |
| product_id | UUID | FK (denormalized from variant) |
| variant_id | UUID | FK |
| order_item_id | UUID | FK. Required for "Verified Purchase". |
| rating | SMALLINT | 1–5, CHECK constraint. |
| title | VARCHAR(120) | |
| body | TEXT | Maximum 2,000 characters. |
| status | VARCHAR(20) | `PENDING`, `PUBLISHED`, `HIDDEN`, `REJECTED`. |
| helpful_count | INTEGER | |
| seller_reply | TEXT | Optional. |
| replied_at | TIMESTAMPTZ | |
| created_at, updated_at | TIMESTAMPTZ | |

Unique: `(user_id, order_item_id)`. A buyer can review each order item only once.

### 13.2 `review_media`, `review_reports`, `review_summaries`

- `review_media`: `review_id`, `media_id` (FK media_assets, nullable), `url`, `type` (`IMAGE`, `VIDEO`), `status`, `sort_order`. Maximum 5 per review. `url` stores the CDN URL; `media_id` links the library asset.
- `review_reports`: `review_id`, `reporter_id`, `reason`, `status`, `handled_by`.
- `review_summaries`: `product_id` (PK), `avg_rating`, `count_total`, `count_1` through `count_5`, `updated_at`. Updated by a job, not calculated on page load.

## 14. Customer Support

### 14.1 `tickets` and `ticket_messages`

- `tickets`: `id`, `ticket_number`, `user_id` (nullable), `order_id` (nullable), `channel` (`WEB`, `WHATSAPP`, `EMAIL`, `CHAT`), `category` (`ORDER`, `PAYMENT`, `SHIPPING`, `RETURN`, `WARRANTY`, `PRODUCT`, `OTHER`), `priority`, `status` (`OPEN`, `WAITING_CUSTOMER`, `RESOLVED`, `CLOSED`), `assigned_to`, `first_response_at`, `resolved_at`.
- `ticket_messages`: `id`, `ticket_id`, `author_type` (`CUSTOMER`, `AGENT`, `SYSTEM`), `author_id`, `body`, `attachments` (JSONB), `created_at`.

SLA metrics: `first_response_at - created_at` and `resolved_at - created_at` are recorded for reporting.

### 14.2 `returns`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK |
| order_item_id | UUID | FK |
| reason | VARCHAR(40) | `DAMAGED`, `WRONG_ITEM`, `NOT_AS_DESCRIBED`, `MISSING_PARTS`, `OTHER`. |
| description | TEXT | |
| evidence | JSONB | List of photo or video URLs. |
| status | VARCHAR(20) | `REQUESTED`, `APPROVED`, `REJECTED`, `PICKUP_SCHEDULED`, `RECEIVED`, `INSPECTED`, `REFUNDED`, `REPLACED`. |
| requested_at | TIMESTAMPTZ | Must be within 7 days of `delivered_at`. |
| resolution | VARCHAR(20) | `REFUND`, `REPLACEMENT`. |
| return_awb | VARCHAR(40) | |

### 14.3 `warranty_claims`

- `id`, `order_item_id`, `serial_number`, `issue_description`, `status` (`SUBMITTED`, `IN_REVIEW`, `SENT_TO_SERVICE_CENTER`, `REPAIRED`, `REPLACED`, `REJECTED`, `CLOSED`), `service_center_id`, `external_ticket_no`, `created_at`.
- `warranty_policies`: `product_id`, `warranty_type`, `duration_months`, `terms_url`.

Validation: warranty period is calculated from `orders.paid_at` or `shipments.delivered_at` depending on product policy. The value used must be recorded in `warranty_claims`.

## 15. Notifications

### 15.1 `notification_templates`

- `code` (unique, e.g., `ORDER_PAID`, `SHIPMENT_UPDATED`, `OTP_LOGIN`), `channel` (`WHATSAPP`, `EMAIL`, `SMS`, `IN_APP`), `locale` (`id-ID`), `subject`, `body_template`, `is_active`.
- WhatsApp templates must be approved by Meta (template messages) before use.

### 15.2 `notifications`

- `id`, `user_id` (nullable), `recipient_address` (masked in logs), `channel`, `template_code`, `payload` (JSONB), `status` (`QUEUED`, `SENT`, `DELIVERED`, `READ`, `FAILED`), `attempts`, `provider_message_id`, `sent_at`, `created_at`.

### 15.3 `notification_preferences`

- `user_id`, `category` (`ORDER`, `SHIPPING`, `PROMO`, `NEWSLETTER`, `REVIEW`), `channel`, `enabled`, `updated_at`. PK `(user_id, category, channel)`.

Transactional notifications (orders, payments, shipments) are always enabled. Promotional notifications follow preferences and consent.

## 16. Consent and Privacy

### 16.1 `consents`

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK, nullable for guests |
| email_or_phone | VARCHAR(255) | For guests who do not have an account yet. |
| purpose | VARCHAR(40) | `MARKETING_EMAIL`, `MARKETING_WHATSAPP`, `PERSONALIZATION`, `NEWSLETTER`. |
| granted | BOOLEAN | |
| source | VARCHAR(40) | `NEWSLETTER_FORM`, `CHECKOUT`, `ACCOUNT_SETTINGS`. |
| policy_version | VARCHAR(20) | Privacy policy version the user agreed to. |
| ip_address | INET | |
| recorded_at | TIMESTAMPTZ | |

Every consent change is added as a new row. The current status is taken from the latest row per purpose. Consent rows are never updated or deleted.

### 16.2 `data_requests`

- `id`, `user_id`, `type` (`ACCESS`, `CORRECTION`, `DELETION`, `PORTABILITY`, `OBJECTION`), `status` (`RECEIVED`, `VERIFIED`, `IN_PROGRESS`, `COMPLETED`, `REJECTED`), `due_at`, `completed_at`, `handled_by`, `notes`.

Response deadlines follow the PDP Law and are set by the legal team.

### 16.3 Anonymizing Deleted Accounts

When an account is deleted:
- Identity data (name, email, phone number, addresses, birth date, photo) is deleted or anonymized.
- Transaction data is kept in anonymous form as required by tax and financial obligations, with `user_id` replaced by an anonymous ID.
- Reviews remain visible as "Nusatronik User" unless the user chooses to delete them.
- Audit logs record that a deletion happened, without personal data.

## 17. Audit and Internal Users

### 17.1 `audit_logs`

| Column | Type | Notes |
|---|---|---|
| id | BIGSERIAL | PK |
| actor_type | VARCHAR(20) | `USER`, `ADMIN`, `SYSTEM`, `PROVIDER` |
| actor_id | UUID | |
| action | VARCHAR(60) | Examples: `variant.price.update`, `refund.approve`. |
| entity_type | VARCHAR(40) | |
| entity_id | UUID | |
| before | JSONB | |
| after | JSONB | |
| ip_address | INET | |
| created_at | TIMESTAMPTZ | |

This table is append-only. Write permission is removed from the application account, leaving only insert. Retention is 1 year, then archived.

### 17.2 `price_history`

- `variant_id`, `old_price`, `new_price`, `changed_by`, `reason`, `effective_at`, `created_at`.

## 18. Content and Homepage

### 18.1 `banners`

- `id`, `placement` (`HERO`, `FLASH_OFFER`, `NEW_ARRIVALS`, `NEWSLETTER`), `title`, `subtitle`, `cta_label`, `cta_url`, `image_desktop_url`, `image_mobile_url`, `alt_text`, `starts_at`, `ends_at`, `sort_order`, `is_active`.

### 18.2 `home_sections`

Controls the order of homepage blocks without redeployment.

- `id`, `section_type` (`HERO`, `CATEGORY_CIRCLES`, `PRODUCT_CAROUSEL`, `FLASH_OFFER`, `NEW_ARRIVALS`, `RECOMMENDED`, `TRUST_STRIP`, `NEWSLETTER`), `title`, `config` (JSONB, e.g., product source and item count), `sort_order`, `is_visible`, `starts_at`, `ends_at`.

### 18.3 `pages`, `faqs`

- `pages`: `slug` (unique), `title`, `body` (Markdown), `published_at`, `updated_by`. Used for Privacy Policy, Terms and Conditions, Return Policy, and About Us.
- `faqs`: `id`, `category`, `question`, `answer`, `sort_order`, `is_published`.

## 19. Important Indexes (Summary)

| Table | Index | Purpose |
|---|---|---|
| products | `(status, published_at DESC)` | Latest active product list. |
| products | GIN on `search_keywords` | Synonym search. |
| variants | `(product_id)` | Get variants per product. |
| stock_levels | PK `(variant_id, warehouse_id)` | Fast stock lookup. |
| orders | `(user_id, created_at DESC)` | Order history. |
| orders | `(status, expires_at)` | Expiry job. |
| payments | `(provider, provider_transaction_id)` | Webhook mapping. |
| shipments | `(awb_number)` | Tracking lookup. |
| reviews | `(product_id, status, created_at DESC)` | Product reviews. |
| media_assets | unique `(storage_key)` | Upload lookup and duplicate prevention. |
| media_assets | `(status, created_at)` | Orphan cleanup. |
| media_usages | `(entity_type, entity_id)` | Find assets for an entity. |
| import_jobs | `(status, created_at)` | Job polling and worker pickup. |
| import_job_errors | `(job_id, row_number)` | Error report generation. |
| notifications | `(status, created_at)` | Retry sending. |
| audit_logs | `(entity_type, entity_id, created_at)` | History per entity. |

Partial indexes for active data: e.g., `WHERE deleted_at IS NULL` or `WHERE status = 'ACTIVE'`.

## 20. Partitioning and Data Retention

| Table | Strategy | Retention |
|---|---|---|
| stock_movements | Monthly partitions by `created_at` | 3 years in active tables, then archived. |
| audit_logs | Monthly partitions | 1 year active, then encrypted archive. |
| payment_events | Monthly partitions | 2 years. |
| shipment_events | Monthly partitions | 2 years. |
| notifications | Monthly partitions | 6 months. |
| sessions | Delete expired rows daily | 30 days after expiry. |
| otp_codes | Delete hourly | 24 hours. |
| carts (ABANDONED) | Delete | 90 days after inactivity. |
| ip_address in sessions | Set NULL | 90 days. |
| media_assets (UNASSIGNED) | Delete object and row | 30 days after upload with no usage. |
| import_jobs (source and report objects) | Delete from R2 | 30 days after completion; job metadata kept for 1 year. |

## 21. Consistency and Transactions

### 21.1 Critical Rules

1. **Stock deduction** happens only inside a database transaction that also updates the order status.
2. **Order creation** uses an `idempotency_key` unique per user. A second request with the same key returns the existing order.
3. **Payment webhooks** are processed in a single transaction: insert into `payment_events`, update `payments`, update `orders`, and convert reservations.
4. **Order status changes** use `version` (optimistic locking). Conflicts return HTTP 409.
5. **Vouchers** and **promotion quotas** are decremented with `UPDATE ... WHERE used_count < total_quota` and by checking the number of affected rows.

### 21.2 Example: Converting a Reservation on Successful Payment

```sql
BEGIN;

-- 1. Lock the related stock row
SELECT on_hand, reserved
FROM stock_levels
WHERE variant_id = $1 AND warehouse_id = $2
FOR UPDATE;

-- 2. Ensure the reservation is still HELD
UPDATE stock_reservations
SET status = 'COMMITTED', updated_at = now()
WHERE order_id = $3 AND variant_id = $1 AND status = 'HELD';

-- 3. Decrease on_hand and reserved
UPDATE stock_levels
SET on_hand = on_hand - $4,
    reserved = reserved - $4,
    version = version + 1,
    updated_at = now()
WHERE variant_id = $1 AND warehouse_id = $2;

-- 4. Record in the ledger
INSERT INTO stock_movements (variant_id, warehouse_id, movement_type, quantity_delta, reference_type, reference_id)
VALUES ($1, $2, 'COMMIT', -$4, 'ORDER', $3);

-- 5. Update order status
UPDATE orders
SET status = 'PAID', payment_status = 'PAID', paid_at = now(), version = version + 1
WHERE id = $3 AND status = 'PENDING_PAYMENT';

COMMIT;
```

If `UPDATE orders` changes no rows (status is no longer `PENDING_PAYMENT`), the transaction is rolled back and the webhook is recorded as a duplicate or late event.

### 21.3 Example: Reservation at Checkout

Redis is tried first for low latency, using an atomic Lua script. After success, the system writes to `stock_reservations` with status `HELD` and increments `stock_levels.reserved` in a database transaction. If the second step fails, the Redis reservation is rolled back.

Reconciliation runs every 5 minutes to match Redis with `stock_reservations`.

## 22. Migrations and Seeding

- Migrations are managed with Prisma Migrate. Every migration must pass review and be tested in staging.
- Risky column changes follow the expand-and-contract pattern: add the new column, write to both, backfill data, then remove the old column in a later release.
- Master data (regions, couriers, attribute_definitions, roles, permissions) is loaded with idempotent seed scripts.
- Region data is imported from the official source and verified by row count per level.

## 23. Pre-Release Schema Checklist

- [ ] All monetary values use `BIGINT`.
- [ ] CHECK constraints for stock, prices, and order totals exist.
- [ ] Indexes for main queries are created and tested with `EXPLAIN ANALYZE`.
- [ ] Sensitive personal data is encrypted at the column level.
- [ ] Retention and partitioning policies are configured.
- [ ] Application database account is limited (least privilege).
- [ ] Master seed data has been retested.
- [ ] Concurrency tests for checkout and flash sales have passed.
- [ ] Media upload validation, variant generation, usage tracking, and orphan cleanup are tested.
- [ ] Import dry-run, partial success, atomic rollback, and error-report retention are tested.
- [ ] The four-image minimum for publishable products is enforced.

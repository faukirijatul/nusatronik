# API Contract — Nusatronik

API version: v1 · Base URL: `https://nusatronik-api.fauki.com/v1` · Format: JSON (UTF-8)

## 1. General Principles

- **REST** with plural nouns as resources (`/products`, `/orders`).
- **All money** is sent as integer Rupiah (`"price": 249999`), not strings. Clients format the display.
- **Times** are sent in ISO 8601 UTC (`"2026-12-04T07:30:00Z"`). Clients display them in WIB or the user's time zone.
- **Versioning** through the path (`/v1`). Breaking changes require `/v2`.
- **Pagination** is cursor-based: `?limit=24&cursor=abc`. Responses include `next_cursor`.
- **Idempotency** for state-changing operations (checkout, payments, refunds): the `Idempotency-Key` header is required (UUID, valid for 24 hours).
- **Error message language** follows the `Accept-Language` header. Default `id-ID`.
- **Rate limits:** `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` headers. When exceeded, a 429 response with `Retry-After`.

## 2. Authentication

### 2.1 Token Types

| Token | Format | Lifetime | Storage |
|---|---|---|---|
| Access token | JWT (RS256) | 15 minutes | Client memory (not localStorage). |
| Refresh token | Opaque string | 30 days, rotated | `HttpOnly`, `Secure`, `SameSite=Strict` cookie, path `/auth`. |

Access header: `Authorization: Bearer <access_token>`.

### 2.2 Email OTP Login Flow

```
POST /auth/otp/request   { "email": "budi@example.com", "purpose": "LOGIN" }
→ 202 { "otp_id": "...", "expires_in": 300, "resend_after": 60 }

POST /auth/otp/verify    { "otp_id": "...", "code": "123456" }
→ 200 { "access_token": "...", "expires_in": 900, "user": { ... } }
   + Set-Cookie: refresh_token=...
```

### 2.3 Email and Password Login

```
POST /auth/login  { "email": "rani@example.com", "password": "..." }
```

After five consecutive failures, the account is temporarily locked for 15 minutes and the user is asked for a CAPTCHA.

### 2.4 Google Sign-In

```
POST /auth/google  { "id_token": "..." }
```

### 2.5 Refresh and Logout

```
POST /auth/refresh   (refresh_token cookie) → 200 { "access_token": "...", "expires_in": 900 }
POST /auth/logout    → 204
POST /auth/logout-all → 204   (revokes all sessions)
```

## 3. Response Format

### 3.1 Success

```json
{
  "data": { ... },
  "meta": { "request_id": "req_01HZX..." }
}
```

For lists:

```json
{
  "data": [ ... ],
  "meta": { "request_id": "req_01HZX...", "next_cursor": "eyJpZCI6..." }
}
```

### 3.2 Error

```json
{
  "error": {
    "code": "STOCK_INSUFFICIENT",
    "message": "Insufficient stock for NovaBook Pro 14 Laptop (Black).",
    "details": [
      { "field": "items[0].quantity", "available": 2 }
    ]
  },
  "meta": { "request_id": "req_01HZX..." }
}
```

The message above reads, in English: "Stock for NovaBook Pro 14 (Black) is insufficient."

### 3.3 Common Error Codes

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid input. Details per field. |
| 401 | `UNAUTHORIZED` | Token missing or expired. |
| 403 | `FORBIDDEN` | No permission. |
| 404 | `NOT_FOUND` | Resource does not exist. |
| 409 | `CONFLICT` | Version conflict or invalid status. |
| 409 | `IDEMPOTENCY_KEY_REUSED` | Key reused with a different body. |
| 410 | `GONE` | Session or reservation expired. |
| 422 | `PRICE_CHANGED` | Price changed since the cart was created. |
| 422 | `STOCK_INSUFFICIENT` | Not enough stock. |
| 422 | `VOUCHER_INVALID` | Voucher not valid (reason code in `details`). |
| 422 | `ORDER_LIMIT_EXCEEDED` | Purchase limit exceeded. |
| 422 | `COD_NOT_AVAILABLE` | COD not available for this address or amount. |
| 422 | `COURIER_UNAVAILABLE` | Courier does not serve this route. |
| 429 | `RATE_LIMITED` | Too many requests. |
| 500 | `INTERNAL_ERROR` | Server error. Include `request_id` when reporting. |
| 503 | `SERVICE_DEGRADED` | Service temporarily limited (e.g., during a flash sale). |

Error messages are written for end users. Technical details exist only in logs.

## 4. Catalog

### 4.1 Categories

| Method | Path | Description |
|---|---|---|
| GET | `/categories` | Category tree (for menus and round category icons). |
| GET | `/categories/{slug}` | Category details and available filters. |

Example response for `GET /categories/laptop`:

```json
{
  "data": {
    "id": "cat_01",
    "name": "Laptop",
    "slug": "laptop",
    "filters": [
      { "key": "price", "type": "range", "min": 2000000, "max": 60000000 },
      { "key": "brand", "type": "multi", "options": [{ "value": "novatech", "label": "NovaTech", "count": 12 }] },
      { "key": "ram_gb", "type": "multi", "label": "RAM", "options": [{ "value": "16", "label": "16 GB", "count": 34 }] },
      { "key": "in_stock", "type": "boolean", "label": "Available" }
    ]
  }
}
```

### 4.2 Product List

`GET /products?category=laptop&brand=novatech&price_min=5000000&price_max=15000000&sort=best_selling&limit=24&cursor=...`

| Parameter | Value |
|---|---|
| `category` | Category slug |
| `q` | Search keyword (for search, use `/search`) |
| `brand` | List of slugs, comma-separated |
| `price_min`, `price_max` | Rupiah |
| `rating_min` | 1 to 5 |
| `in_stock` | `true` |
| `attrs` | Attribute filter, e.g., `ram_gb:16,32;storage_gb:512` |
| `sort` | `relevance`, `best_selling`, `price_asc`, `price_desc`, `newest`, `rating_desc` |
| `limit` | 1 to 60, default 24 |
| `cursor` | Cursor from the previous response |

Example item in a list:

```json
{
  "id": "prd_01HZ...",
  "slug": "novabook-pro-14",
  "name": "NovaBook Pro 14",
  "tagline": "Power Meets Portability",
  "brand": { "name": "NovaTech", "slug": "novatech" },
  "primary_image": { "url": "https://cdn.nusatronik.id/...webp", "alt": "NovaBook Pro 14 in Black" },
  "price": { "amount": 24999000, "compare_at": null, "currency": "IDR" },
  "rating": { "average": 4.7, "count": 1200 },
  "badges": ["FREE_SHIPPING", "ORIGINAL"],
  "stock_status": "AVAILABLE"
}
```

`stock_status` values: `AVAILABLE`, `LOW_STOCK` (below the threshold), `OUT_OF_STOCK`, `PREORDER`.

### 4.3 Product Detail

`GET /products/{slug}`

Response contains: product data, active variants with price per variant, gallery, and specification attributes. Warranty policy is included.

Not yet included: the stock summary, rating summary, and related products. These are planned.

Note: the stock shown is a summary (`AVAILABLE`, `LOW_STOCK`, `OUT_OF_STOCK`) for public display. Exact stock counts are not sent to public clients, except when fewer than 5 units remain ("X units left").

### 4.4 Variants and Availability

`GET /products/{slug}/variants/{sku}/availability?postal_code=40115`

Response shows availability and estimated arrival per warehouse that can serve the destination postal code.

### 4.5 Search

| Method | Path | Description |
|---|---|---|
| GET | `/search/suggest?q=lap` | Autocomplete: categories, products, brands, and history (max 8). |
| GET | `/search?q=charger iphone 20w&limit=24` | Full search results with facets. |

### 4.6 Homepage

`GET /home` returns homepage blocks from `home_sections` in the order set by admin. Each block contains ready-to-display data, including the flash sale countdown with `server_time` for synchronization.

```json
{
  "data": {
    "server_time": "2026-12-04T07:30:00Z",
    "sections": [
      { "type": "HERO", "items": [ ... ] },
      { "type": "CATEGORY_CIRCLES", "items": [ ... ] },
      { "type": "FLASH_OFFER", "ends_at": "2026-12-04T10:30:00Z", "items": [ ... ] }
    ]
  }
}
```

The response is cached at the CDN for 60 seconds with `stale-while-revalidate=300`.

### 4.7 Flash Sales

| Method | Path | Description |
|---|---|---|
| GET | `/promotions/flash-sales/active` | Currently running flash sales. |
| GET | `/promotions/flash-sales/{id}` | Flash sale details and products. |
| POST | `/promotions/flash-sales/{id}/queue` | Join the queue during high traffic. Returns `queue_token` and position. |
| GET | `/promotions/flash-sales/{id}/queue/{token}` | Queue status. |

## 5. Account

| Method | Path | Description |
|---|---|---|
| GET | `/me` | User profile. |
| PATCH | `/me` | Update name, birth date, and avatar. The avatar is sent as `avatar_media_id`. |
| POST | `/me/email` | Change email (re-verification). |
| POST | `/me/phone` | Change phone number (OTP verification). |
| PUT | `/me/password` | Change password (requires current password). |
| POST | `/me/2fa/setup` | Set up two-factor authentication (P1). |
| GET | `/me/sessions` | List of active devices. |
| DELETE | `/me/sessions/{id}` | Revoke one session. |
| POST | `/me/data-requests` | Submit a personal data request (access, correction, deletion, export). |
| DELETE | `/me` | Request account deletion (uses the `data_requests` flow). |

### 5.1 Addresses

| Method | Path | Description |
|---|---|---|
| GET | `/me/addresses` | List addresses. |
| POST | `/me/addresses` | Add an address. Maximum 10. |
| PATCH | `/me/addresses/{id}` | Update an address. |
| DELETE | `/me/addresses/{id}` | Delete (soft delete). |
| PUT | `/me/addresses/{id}/default` | Set as default address. |

Example body for `POST /me/addresses`:

```json
{
  "label": "Home",
  "recipient_name": "Rani Pratiwi",
  "phone": "+628123456789",
  "district_id": 3173030,
  "postal_code": "12160",
  "street_address": "Jl. Kebayoran Lama Raya No. 12",
  "detail": "Black gate, opposite the minimarket",
  "is_default": true
}
```

### 5.2 Regions

| Method | Path | Description |
|---|---|---|
| GET | `/regions/provinces` | List of provinces. |
| GET | `/regions/{id}/children` | Child regions (cities, districts, villages). |
| GET | `/regions/search?q=kebayoran&level=3` | District autocomplete. |
| GET | `/regions/postal-codes?district_id=...` | Postal codes for a district. |

## 6. Cart

The cart is available for guests and logged-in users. Guests receive `X-Cart-Token` in the first response and must send it with later requests.

| Method | Path | Description |
|---|---|---|
| GET | `/cart` | Cart contents and total summary. |
| POST | `/cart/items` | Add an item. Body: `{ "variant_id": "...", "quantity": 1 }`. |
| PATCH | `/cart/items/{id}` | Change quantity or `selected` status. |
| DELETE | `/cart/items/{id}` | Remove an item. |
| POST | `/cart/merge` | Merge the guest cart into the account after login. |
| POST | `/cart/vouchers` | Apply a voucher. Body: `{ "code": "HEMAT50" }`. |
| DELETE | `/cart/vouchers/{code}` | Remove a voucher. |
| POST | `/cart/validate` | Validate prices, stock, and purchase limits before checkout. |

Example response for `GET /cart`:

```json
{
  "data": {
    "id": "cart_01",
    "items": [
      {
        "id": "ci_01",
        "variant_id": "var_01",
        "product_name": "TuneFlow Pro",
        "variant_label": "White",
        "image_url": "https://cdn.nusatronik.id/...webp",
        "unit_price": 1299000,
        "compare_at_price": 1499000,
        "quantity": 1,
        "max_quantity": 5,
        "selected": true,
        "line_total": 1299000,
        "issues": []
      }
    ],
    "summary": {
      "subtotal": 1299000,
      "discount_total": 0,
      "shipping_estimate": null,
      "grand_total_estimate": 1299000,
      "currency": "IDR"
    },
    "vouchers": []
  }
}
```

If there are changes, `issues` contains codes such as `PRICE_CHANGED` or `STOCK_LIMITED` with old and new values.

## 7. Shipping and Rates

| Method | Path | Description |
|---|---|---|
| POST | `/shipping/quotes` | Calculate rates for all couriers for the cart and address. |
| GET | `/shipping/couriers` | List of active couriers. |

Body for `POST /shipping/quotes`:

```json
{
  "address_id": "addr_01",
  "items": [ { "variant_id": "var_01", "quantity": 1 } ]
}
```

Response:

```json
{
  "data": {
    "origin_warehouse": "JKT-01",
    "options": [
      {
        "courier": "JNE",
        "service": "REG",
        "label": "JNE Regular",
        "price": 18000,
        "discounted_price": 0,
        "etd_min_days": 2,
        "etd_max_days": 3,
        "supports_cod": true,
        "supports_insurance": true,
        "tags": ["CHEAPEST"]
      }
    ],
    "chargeable_weight_grams": 2400
  }
}
```

Tags: `FASTEST`, `CHEAPEST`, `INSTANT`.

## 8. Checkout

### 8.1 Flow

```
1. POST /checkout                       → create checkout session from cart
2. PUT  /checkout/{id}/address          → select address
3. PUT  /checkout/{id}/shipping         → select courier and service
4. PUT  /checkout/{id}/payment-method   → select payment method
5. PUT  /checkout/{id}/invoice          → (optional) NPWP and company name
6. POST /checkout/{id}/place-order      → create order, reserve stock, pay
7. GET  /orders/{id}                    → poll payment status
```

A checkout session is valid for 30 minutes after creation. After that, it becomes `EXPIRED` (HTTP 410) and the user must start again.

### 8.2 Create Session

```
POST /checkout
Idempotency-Key: 8f1c...
{ "cart_id": "cart_01", "selected_item_ids": ["ci_01"] }
```

Response: `{ "data": { "id": "chk_01", "expires_at": "...", "status": "IN_PROGRESS", "steps_completed": [] } }`

### 8.3 Select Payment Method

```
PUT /checkout/{id}/payment-method
{ "method": "QRIS" }
```

Available methods: `QRIS`, `GOPAY`, `OVO`, `DANA`, `SHOPEEPAY`, `LINKAJA`, `VA_BCA`, `VA_MANDIRI`, `VA_BNI`, `VA_BRI`, `VA_PERMATA`, `VA_CIMB`, `CARD`, `PAYLATER_AKULAKU`, `PAYLATER_KREDIVO`, `PAYLATER_SPAYLATER`, `BANK_TRANSFER_MANUAL`. `COD` is added in phase 2 (PAY-07).

The response includes `available: true|false` and a `reason` if unavailable (e.g., COD not served in the area).

### 8.4 Place Order

```
POST /checkout/{id}/place-order
Idempotency-Key: 8f1c...
```

201 response:

```json
{
  "data": {
    "order": {
      "id": "ord_01",
      "order_number": "NS-261204-A7K3Q",
      "status": "PENDING_PAYMENT",
      "grand_total": 1317000,
      "expires_at": "2026-12-05T07:30:00Z"
    },
    "payment": {
      "method": "VA_BCA",
      "status": "PENDING",
      "instructions": {
        "type": "VIRTUAL_ACCOUNT",
        "bank": "BCA",
        "account_number": "39012345678901",
        "amount": 1317000,
        "expires_at": "2026-12-05T07:30:00Z"
      }
    }
  }
}
```

For QRIS: `instructions.type = "QR"` with `qr_string` and `qr_image_url`. For e-wallets: `instructions.type = "DEEPLINK"` with `deeplink_url`. For cards: `instructions.type = "REDIRECT"` with `redirect_url` (3D Secure).

If stock is insufficient, the response is 422 `STOCK_INSUFFICIENT` with a list of problematic items. The cart is unchanged.

### 8.5 Guests

Guest checkout requires `guest_email` or `guest_phone` (one is required, both recommended) and WhatsApp OTP for the phone number if COD is selected.

## 9. Orders

| Method | Path | Description |
|---|---|---|
| GET | `/orders` | Order history for the logged-in user (cursor pagination). |
| GET | `/orders/{id}` | Order details, items, payment, and shipment. |
| GET | `/orders/{id}/timeline` | Order status history. |
| POST | `/orders/{id}/cancel` | Cancel (only before `SHIPPED`). Body: `{ "reason": "CHANGED_MIND" }`. |
| POST | `/orders/{id}/reorder` | Add the items back to the cart. |
| GET | `/orders/{id}/invoice` | Download the PDF invoice (temporary link valid for 15 minutes). |
| POST | `/orders/{id}/pay` | Retry payment for an order in `PENDING_PAYMENT`. |

### 9.1 Tracking Without Login

`GET /track?order_number=NS-261204-A7K3Q&contact=rani@example.com`

The response contains order status and shipment timeline. If `contact` does not match, the response is identical to "not found" to prevent enumeration.

### 9.2 Order Shipments

| Method | Path | Description |
|---|---|---|
| GET | `/orders/{id}/shipments` | List of packages and status. |
| GET | `/shipments/{awb}/events` | Status change history from the courier. |

## 10. Payments

| Method | Path | Description |
|---|---|---|
| GET | `/payments/{id}` | Payment status. |
| POST | `/webhooks/payments/{provider}` | Webhook from the gateway. Signature verification is required. Does not use user authentication. |
| POST | `/webhooks/shipping/{courier}` | Webhook from couriers. |

Webhook rules:
- Verify the signature according to the provider's documentation. Reject with 401 if invalid.
- Reply 200 after the event is stored in `payment_events`, not after full processing.
- Duplicate events receive 200 without reprocessing.
- Provider retries are handled with idempotency based on `event_id`.

## 11. Reviews

| Method | Path | Description |
|---|---|---|
| GET | `/products/{slug}/reviews?sort=newest&rating=5&with_media=true&limit=10` | List of published reviews. |
| GET | `/products/{slug}/reviews/summary` | Average and star distribution. |
| POST | `/reviews` | Write a review. Body: `order_item_id`, `rating`, `title`, `body`, `media_ids`. |
| PATCH | `/reviews/{id}` | Edit a review within 7 days. |
| POST | `/reviews/{id}/helpful` | Mark as helpful (once per user). |
| POST | `/reviews/{id}/reports` | Report a review. |
| POST | `/media/uploads` | Request a presigned upload URL. Body: `purpose` (`PROFILE_PHOTO`, `REVIEW_MEDIA`, `RETURN_EVIDENCE`), `content_type`. |

Customer media upload: the client requests a presigned URL for a purpose, uploads directly to object storage, then sends the `media_id` when creating the profile update, review, or return. Limits: 5 MB per file; one file for a profile photo, five files per review, and up to ten files per return. JPEG, PNG, or WebP. The media service lands in Phase 0.5, customer presigned uploads land with accounts in Sprint 5, and the review flow enables them in Sprint 6.

## 12. Wishlist

| Method | Path | Description |
|---|---|---|
| GET | `/me/wishlist` | Get the wishlist. |
| POST | `/me/wishlist/items` | Add a product. Body: `{ "product_id": "..." }`. |
| DELETE | `/me/wishlist/items/{product_id}` | Remove a product. |

## 13. Promotions and Vouchers

| Method | Path | Description |
|---|---|---|
| POST | `/vouchers/validate` | Check a voucher before applying it. |
| GET | `/me/vouchers` | The user's vouchers. |
| POST | `/referrals/apply` | Enter a referral code on a new account. |
| GET | `/me/referral` | The user's referral code and statistics. |

## 14. Customer Service

| Method | Path | Description |
|---|---|---|
| GET | `/help/faqs?category=shipping` | FAQs. |
| GET | `/help/pages/{slug}` | Policy pages. |
| POST | `/tickets` | Create a ticket. Body: `order_id` (optional), `category`, `subject`, `message`. |
| GET | `/tickets` | The user's tickets. |
| GET | `/tickets/{id}` | Details and message history. |
| POST | `/tickets/{id}/messages` | Reply to a ticket. |
| POST | `/returns` | Request a return. Body: `order_item_id`, `reason`, `description`, `media_ids`. |
| GET | `/returns/{id}` | Return status. |
| POST | `/warranty-claims` | Submit a warranty claim. Body: `order_item_id`, `serial_number`, `issue_description`. |
| GET | `/warranty-claims/{id}` | Claim status. |

Return validation:
- Order status is `DELIVERED` or `COMPLETED`.
- No more than 7 days since `delivered_at`.
- Reasons `DAMAGED`, `WRONG_ITEM`, `NOT_AS_DESCRIBED`, or `MISSING_PARTS` require photo evidence.

## 15. Notifications

| Method | Path | Description |
|---|---|---|
| GET | `/me/notifications?cursor=...` | In-app notification center. |
| PATCH | `/me/notifications/{id}/read` | Mark as read. |
| POST | `/me/notifications/read-all` | Mark all as read. |
| GET | `/me/notification-preferences` | Preferences per category and channel. |
| PUT | `/me/notification-preferences` | Update preferences. |

## 16. Consent and Privacy

| Method | Path | Description |
|---|---|---|
| POST | `/newsletter/subscribe` | Subscribe. Body: `email`, `consent: true`, `policy_version`. |
| POST | `/newsletter/unsubscribe` | Unsubscribe using the token from the email. |
| GET | `/me/consents` | Current consent status. |
| PUT | `/me/consents/{purpose}` | Change a consent. Every change is recorded. |
| POST | `/me/data-requests` | Data request (see section 5). |
| GET | `/me/data-export/{request_id}` | Download the data export (temporary link). |

Every newsletter endpoint must include `consent: true` and the policy version. Requests without explicit consent are rejected with 422.

## 17. Admin API

All admin endpoints are under `/admin/v1/...` and can only be accessed with a token that has an admin role. Every change is recorded in `audit_logs`.

### 17.1 Catalog

Every write below requires the `product.write` permission. Request and response bodies use snake_case, and responses are wrapped in `data`.

| Method | Path | Description |
|---|---|---|
| POST | `/admin/v1/brands` | Create a brand. Planned for Sprint 1. |
| PATCH | `/admin/v1/brands/{id}` | Update a brand, including logo and official distributor flag. Planned for Sprint 1. |
| POST | `/admin/v1/categories` | Create a category. |
| PATCH | `/admin/v1/categories/{id}` | Update a category. Parent changes that would create a cycle are rejected. |
| POST | `/admin/v1/attribute-definitions` | Create an attribute definition (filter and spec value types). |
| POST | `/admin/v1/products` | Create a product in `DRAFT` status. |
| PATCH | `/admin/v1/products/{id}` | Update a product. `category_ids` replaces the category list, and the first ID is the primary category. |
| PUT | `/admin/v1/products/{id}/attributes` | Replace all attribute values. Each value must match its definition type. |
| POST | `/admin/v1/products/{id}/publish` | Publish. Validates completeness: at least one active variant, four images (PDP-01), a category, and a warranty type other than `NONE`. The four-image rule is raised from the current one-image check when the media pipeline lands. Returns 422 `PRODUCT_INCOMPLETE` with the reasons. |
| POST | `/admin/v1/products/{id}/archive` | Archive. |
| POST | `/admin/v1/products/{id}/variants` | Add a variant. |
| PATCH | `/admin/v1/variants/{id}` | Update a variant. `version` is required. A stale version returns 409. A price change is recorded in `price_history`. |
| POST | `/admin/v1/products/{id}/images` | Add an image from the media library by `media_id` (preferred; enabled with the product form in Sprint 1). An external `https` `url` remains accepted as a fallback and must pass the same alt-text and dimension checks. `variant_id` is optional. |
| DELETE | `/admin/v1/images/{id}` | Delete an image. The media asset itself is kept and its usage is removed. |
| GET | `/admin/v1/products?status=DRAFT&q=...` | Product list with filters. Planned, not yet implemented. |

### 17.2 Inventory

Every write below requires `stock.write`.

| Method | Path | Description |
|---|---|---|
| GET | `/admin/v1/stock?variant_id=...` | Stock per warehouse. |
| POST | `/admin/v1/stock/adjustments` | Stock adjustment. `reason` is required. |
| POST | `/admin/v1/stock/imports` | Bulk stock import. |
| GET | `/admin/v1/stock/low` | List of items below threshold. |

### 17.3 Orders

| Method | Path | Description |
|---|---|---|
| GET | `/admin/v1/orders?status=PAID&from=...&to=...` | Order list. |
| GET | `/admin/v1/orders/{id}` | Full details. |
| POST | `/admin/v1/orders/{id}/mark-packing` | Start packing. |
| POST | `/admin/v1/orders/{id}/shipments` | Create a tracking number with the selected courier. |
| POST | `/admin/v1/orders/{id}/cancel` | Cancel with refund. |
| GET | `/admin/v1/shipping-labels?ids=...` | Print labels (batch PDF). |
| POST | `/admin/v1/returns/{id}/approve` | Approve a return. |
| POST | `/admin/v1/returns/{id}/receive` | Mark item as received. |
| POST | `/admin/v1/returns/{id}/inspect` | Inspection result, then refund or replacement. |

### 17.4 Payments and Refunds

| Method | Path | Description |
|---|---|---|
| POST | `/admin/v1/refunds` | Request a refund. Above a set limit, a second approval is required. |
| POST | `/admin/v1/refunds/{id}/approve` | Approve (checker). Cannot be the same person who requested it. |
| GET | `/admin/v1/settlements?provider=MIDTRANS&date=...` | Daily reconciliation results. |

### 17.5 Promotions

| Method | Path | Description |
|---|---|---|
| POST | `/admin/v1/promotions` | Create a flash sale or campaign. |
| PATCH | `/admin/v1/promotions/{id}` | Change schedule or quota (before `LIVE`). |
| POST | `/admin/v1/promotions/{id}/cancel` | Cancel a promotion. |
| POST | `/admin/v1/vouchers` | Create a voucher. |
| PATCH | `/admin/v1/vouchers/{id}` | Update a voucher. |

### 17.6 Content and Reviews

| Method | Path | Description |
|---|---|---|
| GET | `/admin/v1/home-sections` | List of homepage blocks. |
| PUT | `/admin/v1/home-sections/order` | Change block order. |
| POST | `/admin/v1/banners` | Create a banner. |
| GET | `/admin/v1/reviews?status=PENDING` | Moderation queue. |
| POST | `/admin/v1/reviews/{id}/approve` | Approve a review. |
| POST | `/admin/v1/reviews/{id}/reject` | Reject with a reason. |
| GET | `/admin/v1/review-reports` | Review reports. |

### 17.7 Users and Reports

| Method | Path | Description |
|---|---|---|
| GET | `/admin/v1/users?q=...` | Search users (email and phone masked unless the role is authorized). |
| GET | `/admin/v1/users/{id}` | User details. |
| POST | `/admin/v1/users/{id}/suspend` | Suspend an account. |
| GET | `/admin/v1/reports/sales?from=...&to=...&group_by=day` | Sales report. |
| GET | `/admin/v1/reports/products/top?limit=20` | Top products. |
| GET | `/admin/v1/audit-logs?entity_type=...&entity_id=...` | Audit logs. |

### 17.8 Media and Import Jobs

Media-library writes require the `media.write` permission. Product imports require `product.write`; stock imports require `stock.write`, added with the inventory module in Sprint 3. Interactive admin uploads use multipart through the API; bulk uploads use a CLI or presigned flow and write the same media records.

| Method | Path | Description |
|---|---|---|
| POST | `/admin/v1/media` | Upload one image (`multipart/form-data`). Limits: 10 MB, JPEG/PNG/WebP, minimum 1200 px on the long edge. Returns the media asset with its CDN URL and variants. Planned for Phase 0.5. |
| GET | `/admin/v1/media?status=UNASSIGNED&cursor=...` | List media assets, including usage status. Planned. |
| DELETE | `/admin/v1/media/{id}` | Delete an unused asset. Returns 409 if a usage exists. Planned. |
| GET | `/admin/v1/imports/products/template?format=csv\|xlsx` | Download template v1. Planned. |
| POST | `/admin/v1/imports/products?mode=validate\|commit` | Upload a CSV/XLSX import. Returns 202 with `job_id`. Planned. |
| GET | `/admin/v1/imports/{job_id}` | Job status, counters, and a page of row errors. Planned. |
| GET | `/admin/v1/imports/{job_id}/report` | Download the CSV error report. Planned. |

Media rules:
- The API validates MIME and magic bytes, strips EXIF unless required, and generates WebP variants at 400, 800, and 1600 px with `sharp`.
- Objects are stored in Cloudflare R2 and served from an immutable CDN URL. Keys follow `products/{sku}/{index}.{ext}`, `categories/{slug}/icon.{ext}`, `banners/{id}/{label}.{ext}`, `reviews/{review_id}/{index}.{ext}`, and `returns/{return_id}/{index}.{ext}`.
- `product_images.media_id`, `review_media.media_id`, and `users.avatar_media_id` link to the library. External `https` URLs remain accepted for legacy images and as an import fallback only.
- Customer profile-photo, review, and return uploads use presigned URLs with 5 MB per file: one file for a profile photo, five per review, and ten per return. This is enabled with accounts in Sprint 5 and reused by reviews/returns in Sprint 6.

Import rules:
- Template v1 contains `Products`, `Variants`, and `Images` sheets. Products are keyed by `product_slug`; variants by `sku`; images reference `media_key` values from the media manifest. A `media_key` is the `media_assets.storage_key` value.
- Default behavior is a dry run (`mode=validate`). `mode=commit` applies valid rows and returns the remaining errors. `atomic=true` rolls back the whole job on the first failure.
- Limits: 10 MB per file and 5,000 rows per job. Files above that use a CLI batch that creates multiple jobs.
- Imports are idempotent by `product_slug` and `sku`. Patching is the default; omitted fields are left unchanged and `status` defaults to `DRAFT`.
- Stock imports use `POST /admin/v1/stock/imports`, create an `import_jobs` row with `type=STOCK_IMPORT`, and reuse the same status and report endpoints.
- Source files and error reports are kept in R2 for 30 days. Job metadata is kept for 1 year.

## 18. Realtime

WebSocket connection at `wss://realtime.nusatronik.id`, authenticated with an access token.

| Channel | Events | Used for |
|---|---|---|
| `stock:variant:{id}` | `stock.updated` | Update stock status on product pages. |
| `flash:{promo_id}` | `flash.stock`, `flash.ended` | Flash sale stock and automatic closing. |
| `order:{id}` | `order.status_changed` | Update order status without refresh. |
| `support:ticket:{id}` | `message.created` | Chat with CS. |

If the connection drops, the client falls back to polling every 15 seconds until the connection recovers.

## 19. API Security

- All public endpoints are rate limited per IP and per user.
- Admin media and import uploads are rate limited per account and enforce the file limits in section 17.8.
- CORS allows only official domains (`nusatronik.fauki.com`, `nusatronik-admin.fauki.com`, and their Render staging hosts), set through `CORS_ORIGINS`.
- Input validation uses the same Zod schemas as the frontend (`shared/types`).
- Endpoints returning personal data use `Cache-Control: private, no-store`.
- Never return password hashes, raw tokens, card numbers, or other sensitive data.
- Phone numbers and emails in logs and admin responses are masked: `+628****6789`, `ra***@example.com`.
- Access denial uses generic messages to prevent account enumeration.

## 20. Versioning and Deprecation

- Endpoints to be removed receive the header `Deprecation: true` and `Sunset: <date>` at least 6 months in advance.
- Adding fields to responses is not a breaking change. Clients must ignore unknown fields.
- Removing or changing field types requires a new version.
- The API changelog is kept in `docs/api/CHANGELOG.md`.

## 21. Documentation and Contract Testing

- OpenAPI 3.1 specification generated from code (NestJS Swagger) and stored in `docs/api/openapi.json`.
- Contract tests ensure responses match the schema for every public endpoint.
- Postman collection and curl examples are provided for integration partners.
- API sandbox at `sandbox.api.nusatronik.id` with test data and gateway test cards.

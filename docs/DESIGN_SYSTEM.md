# Design System — Nusatronik

Version: 1.0 · Visual reference: the homepage reference (dark navy hero with solid blue accents, round category icons, white product cards, promo blocks, navy newsletter, multi-column footer).

This document is the source of truth for design tokens, components, and UI patterns. If a mockup conflicts with this document, this document wins and the mockup is updated.

## 1. Design Principles

1. **Clear first, then attractive.** Price, stock, and the buy button must be easy to find at a glance.
2. **Premium tech feel, but not cold.** Dark navy surfaces and solid blue accents are used for key moments (hero, flash offers, newsletter). Shopping pages stay light and spacious.
3. **Trust is visible.** Authenticity labels, warranty, and verified reviews appear consistently.
4. **Mobile-first.** Layouts are designed for 360 px screens first, then expanded.
5. **Matches Indonesian shopping habits.** Large prices, clear strikethrough discounts, and easily recognized labels such as "Free Shipping" and "Flash Sale".

## 2. Color

### 2.1 Core Palette

| Token | Hex | Usage |
|---|---|---|
| `--color-brand-500` | `#2563EB` | Primary brand: primary buttons, links, focus, active icons. |
| `--color-brand-600` | `#1D4ED8` | Primary button hover. |
| `--color-brand-700` | `#1E40AF` | Pressed state, text on light backgrounds. |
| `--color-brand-100` | `#DBEAFE` | Info badge background and selected chip. |
| `--color-brand-50`  | `#EFF6FF` | Category card background and soft highlights. |
| `--color-brand-400` | `#60A5FA` | Light blue text on dark backgrounds (hero highlight, footer accents). |
| `--color-brand-300` | `#93C5FD` | Logo accent and decorative details on blue surfaces. |
| `--color-navy-900` | `#0B1020` | Hero and dark footer background. |
| `--color-navy-800` | `#111A33` | Cards on dark backgrounds. |
| `--color-navy-700` | `#1B2747` | Borders and dividers on dark backgrounds. |
| `--color-navy-500` | `#475569` | Secondary text on light backgrounds. |

### 2.2 Brand Surfaces (Solid Only)

| Token | Value | Usage |
|---|---|---|
| `--color-brand-400` | `#60A5FA` | "Starts Here" highlight text in the hero. |
| `--color-brand-500` | `#2563EB` | Brand buttons, logo background, promo highlights. |
| `--color-navy-800` | `#111A33` | Flash Offer banner background. |
| `--color-navy-900` | `#0B1020` | Hero background with product image on top. |

The brand does not use gradients anywhere, including the logo and UI. Solid blue is the only accent color for brand elements.

### 2.3 Semantic Colors

| Token | Hex | Usage |
|---|---|---|
| `--color-success-500` | `#16A34A` | Order success, available stock, positive reviews. |
| `--color-warning-500` | `#F59E0B` | Limited stock, deadline warnings. |
| `--color-danger-500` | `#DC2626` | Errors, out of stock, strikethrough prices when a promo ends. |
| `--color-info-500` | `#0EA5E9` | General information and tips. |
| `--color-promo-500` | `#EF4444` | "Deals" menu text and discount badges. |

### 2.4 Neutrals

| Token | Hex | Usage |
|---|---|---|
| `--color-neutral-0` | `#FFFFFF` | Card and page background. |
| `--color-neutral-50` | `#F8FAFC` | Secondary page background. |
| `--color-neutral-100` | `#F1F5F9` | Input background and skeletons. |
| `--color-neutral-200` | `#E2E8F0` | Card borders and dividers. |
| `--color-neutral-400` | `#94A3B8` | Placeholder and disabled text. |
| `--color-neutral-600` | `#475569` | Secondary text. |
| `--color-neutral-900` | `#0F172A` | Primary text. |

### 2.5 Contrast

All text and background combinations must meet WCAG 2.1 AA:
- Normal text: at least 4.5 : 1.
- Large text (18 pt, or 14 pt bold): at least 3 : 1.
- UI components and interactive icons: at least 3 : 1.

Example that passes: `#2563EB` on `#FFFFFF` (contrast 5.2 : 1). Use `#1D4ED8` for small link text.

## 3. Typography

### 3.1 Font Family

- **Primary:** Inter (Google Fonts), with fallback `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- **Prices and timers:** Inter with `font-variant-numeric: tabular-nums` so numbers do not shift during the countdown.
- **Logo and decorative taglines:** a handwritten-style font may be used for small taglines, at most once per page.

### 3.2 Scale

| Token | Size mobile / desktop | Line height | Weight | Usage |
|---|---|---|---|---|
| `display-xl` | 36 / 64 px | 1.05 | 800 | Hero headline. |
| `display-lg` | 28 / 40 px | 1.1 | 800 | Large section headings. |
| `heading-lg` | 24 / 28 px | 1.2 | 700 | Page titles. |
| `heading-md` | 20 / 22 px | 1.3 | 700 | Section headings ("Trending Products"). |
| `heading-sm` | 17 / 18 px | 1.35 | 600 | Card and modal titles. |
| `body-lg` | 16 / 17 px | 1.5 | 400 | Main paragraph text. |
| `body-md` | 14 / 15 px | 1.5 | 400 | General text and product descriptions. |
| `body-sm` | 12 / 13 px | 1.45 | 400 | Metadata and small labels. |
| `price-lg` | 22 / 26 px | 1.2 | 700 | Price on product pages. |
| `price-md` | 16 / 18 px | 1.25 | 700 | Price on product cards. |
| `price-strike` | 13 / 14 px | 1.2 | 400 | Strikethrough price. |
| `caption` | 11 px | 1.4 | 500 | Small uppercase labels, letter-spacing 0.08 em. |

Minimum text size on mobile is 12 px. No text is smaller than 11 px.

### 3.3 Number and Currency Formats

- Currency: **Rp** followed by a space, dot as thousands separator, no decimals. Example: `Rp 249.999`.
- Strikethrough price: `<s>Rp 299.999</s>` with a discount badge `-17%`.
- Variant price range: `Rp 1.299.000 – Rp 1.499.000`.
- Percentages: `17%` with no space.
- Dates: `4 Desember 2026`. Time: `14.30 WIB`.
- Weight: `1,2 kg` (comma as decimal separator).
- Screen size and capacity: `6,7 inci`, `512 GB`.

Formatting should use `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`, then adjusted to match the examples above (the "Rp" prefix and spacing).

## 4. Spacing, Grid, and Layout

### 4.1 Spacing Scale (4 px base)

| Token | Value |
|---|---|
| `space-1` | 4 px |
| `space-2` | 8 px |
| `space-3` | 12 px |
| `space-4` | 16 px |
| `space-5` | 20 px |
| `space-6` | 24 px |
| `space-8` | 32 px |
| `space-10` | 40 px |
| `space-12` | 48 px |
| `space-16` | 64 px |
| `space-20` | 80 px |

### 4.2 Grid

| Breakpoint | Width | Columns | Margin | Gutter |
|---|---|---|---|---|
| Mobile | < 640 px | 2 (product cards) | 16 px | 12 px |
| Tablet | 640–1023 px | 3–4 | 24 px | 16 px |
| Desktop | 1024–1279 px | 5 | 32 px | 20 px |
| Wide | ≥ 1280 px | 5 | auto, max 1280 px | 24 px |

In the reference, homepage product cards display 5 columns on desktop. On mobile they display 2 columns, with horizontal scrolling for the "Trending" block when needed.

### 4.3 Radius

| Token | Value | Usage |
|---|---|---|
| `radius-sm` | 6 px | Badges and small tags. |
| `radius-md` | 10 px | Inputs and small buttons. |
| `radius-lg` | 14 px | Product cards and panels. |
| `radius-xl` | 20 px | Promo blocks and hero cards. |
| `radius-pill` | 999 px | Primary buttons, category chips, search bar. |
| `radius-circle` | 50% | Round category icons. |

### 4.4 Elevation

| Token | Value | Usage |
|---|---|---|
| `shadow-xs` | `0 1px 2px rgba(15, 23, 42, 0.06)` | Inputs and flat cards. |
| `shadow-sm` | `0 2px 8px rgba(15, 23, 42, 0.08)` | Product cards at rest. |
| `shadow-md` | `0 8px 24px rgba(15, 23, 42, 0.12)` | Cards on hover, dropdowns. |
| `shadow-lg` | `0 16px 40px rgba(15, 23, 42, 0.18)` | Modals, mega menus. |
| `shadow-glow` | `0 8px 24px rgba(37, 99, 235, 0.35)` | Main primary buttons and hero CTA. |

### 4.5 Z-index

| Layer | Value |
|---|---|
| Base content | 0 |
| Sticky header | 100 |
| Dropdown and mega menu | 200 |
| Bottom navigation (mobile) | 300 |
| Toast | 400 |
| Modal and drawer | 500 |
| Overlay | 499 |

## 5. Icons and Illustrations

- Icon style: outline, 1.75 px stroke, rounded corners. Recommended libraries: Lucide or Phosphor.
- Icon sizes: 16 px (inline text), 20 px (buttons and navigation), 24 px (feature highlights), 40 px (category icons inside circles).
- Category icons sit in a circle with a `--color-brand-50` background or a soft tint. Laptop, smartphone, and gaming circles use light blue, light green, or light gray-blue backgrounds to differentiate them.
- Product photos use a white or very light gray background with consistent studio lighting. Ratio 1:1 for cards, 4:5 for detail galleries.
- Hero images may use product renders on a dark background. Hero images must have a descriptive `alt` and must not contain essential text, since the main headline is rendered as HTML.

## 6. Components

### 6.1 Buttons

| Variant | Background | Text | Border | Usage |
|---|---|---|---|---|
| Primary | `--color-brand-500` | white | — | Main actions: "Buy Now", "Pay". |
| Primary hero | `--color-brand-500` + `shadow-glow` | white | — | Hero CTA and promo banners. |
| Secondary | white | `--color-brand-500` | 1 px `--color-brand-500` | "Add to Cart". |
| Ghost | transparent | `--color-neutral-900` | — | Secondary actions, "View All". |
| Destructive | `--color-danger-500` | white | — | Delete, cancel order. |
| Icon | transparent | context-dependent | — | Wishlist, close, small actions. |

Sizes:

| Size | Height | Horizontal padding | Text | Radius |
|---|---|---|---|---|
| sm | 32 px | 12 px | 13 px | `radius-md` |
| md | 40 px | 16 px | 14 px | `radius-pill` |
| lg | 48 px | 24 px | 16 px | `radius-pill` |

Rules:
- Minimum touch height of 44 px on mobile (Apple HIG), using invisible padding if needed.
- States: default, hover, focus-visible (2 px `--color-brand-500` ring with 2 px offset), active, disabled (opacity 0.5, not clickable), loading (spinner with label kept).
- "Add to Cart" and "Buy Now" must always be visible without scrolling on mobile.

### 6.2 Product Card

Structure (top to bottom):
1. Product image on a light background, with an optional badge at the top left ("Best Seller", "Flash", "-17%").
2. Wishlist button (heart icon) at the top right, with a 36 px touch area.
3. Product name, max 2 lines, truncated with ellipsis.
4. Short description (tagline), max 1 line, color `--color-neutral-600`.
5. Main price in `price-md`, with strikethrough price if on promo.
6. Star rating and review count in parentheses, e.g. `(1,2rb)`.
7. Optional label: "Free Shipping", "Limited Stock", or "Pre-order".

States:
- Hover (desktop): shadow rises to `shadow-md`, image scales to 1.02 with a 200 ms transition.
- Out of stock: white 60% overlay on the image, "Out of Stock" label, buy button disabled.
- Skeleton: gray blocks with a shimmer animation while loading.

Review counts on cards use Indonesian abbreviations: `1,2rb` for 1,200, `15jt` for 15 million (display only, in compact view).

### 6.3 Round Category Card

- 96 px diameter on desktop, 72 px on mobile.
- Circle with a pastel background (light blue, light green, light gray, or light amber) and an icon or product photo in the center.
- Label below the circle, `body-sm`, centered.
- The whole card is a link with a touch area of at least 44 px.
- On mobile, the category list can scroll horizontally with edge indicators.

### 6.4 Hero Banner

- 360 px height on desktop, 420 px on mobile.
- Background `--color-navy-900` with a product image on the right.
- `display-xl` headline, with the last word in `--color-brand-400`.
- Subtitle and one CTA.
- Row of three feature highlights with small icons at the bottom.
- Arrow navigation and dot indicators at the bottom right.
- Autoplay every 6 seconds, paused on hover, focus, or when the user has "reduce motion" enabled (`prefers-reduced-motion`).

### 6.5 Flash Offer Block

- `--color-navy-800` background with a product image on the right and a soft blue glow.
- "FLASH OFFERS" heading with a lightning icon.
- Countdown with three boxes: Hours, Minutes, Seconds. Two-digit numbers with small labels below.
- "Shop Now" ghost button in white.
- Countdown updates every second and is synchronized with server time so it does not differ between users.

### 6.6 New Arrivals Block

- Light `--color-brand-50` background.
- "NEW" badge in a burst shape with `--color-brand-500`.
- "Explore Now" button in navy `--color-navy-800`.

### 6.7 Search Bar

- Pill shape, 44 px height, with a magnifier icon on the left.
- Blue search button on the right, submittable with Enter.
- Autocomplete dropdown with categories, products, and history. Maximum 8 suggestions.
- Placeholder: "Search products, brands, or categories".

### 6.8 Header

- Top bar, 36 px high, with `--color-navy-900` background and white `body-sm` text. Contains the promo message, help link, language selector, and order tracking. On mobile the top bar is hidden except for the promo message.
- Main row, 72 px high: logo, search bar, account, wishlist, cart (with item count badge).
- Navigation row, 48 px high: "All Categories" and category links. "Deals" uses `--color-promo-500`.
- On mobile, a compact 56 px header with menu icon, logo, search, and cart. Main navigation is in the bottom navigation.
- The header is sticky and becomes more compact when the user scrolls.

### 6.9 Bottom Navigation (Mobile)

- Four items: Home, Categories, Cart, Account.
- 64 px high with safe area at the bottom.
- Active item uses `--color-brand-500`, inactive items use `--color-neutral-400`.
- Count badge on Cart.

### 6.10 Newsletter

- `--color-navy-900` background, full width, with `radius-xl` on desktop.
- Heading with keywords in blue.
- White pill email input with a blue "Subscribe" button inside.
- Required marketing consent checkbox below the input, with the text: "I agree to receive promotions and recommendations from Nusatronik. You can unsubscribe at any time."
- Success and error messages appear below the form.

### 6.11 Trust Strip

- Four items in one row (desktop) or two columns (mobile).
- Each item: icon in a pastel circle, `heading-sm` title, and `body-sm` description.
- Items: Free Shipping, Easy Returns, 24/7 Support, Genuine Products.

### 6.12 Footer

- `--color-navy-900` background with light gray text `#CBD5E1`.
- Four link columns: Shop, Support, About, and Download App.
- Shop links: All Products, New Arrivals, Best Sellers, Deals, Gift Cards.
- Support links: Track Order, Returns & Refunds, Help Center, Contact Us, Size Guide.
- About links: Our Story, Sustainability, Careers, Blog, Press.
- Download App: Google Play and App Store buttons (shown once the app is ready).
- Bottom row: copyright, social icons, payment badges (QRIS, BCA, Mandiri, BNI, GoPay, OVO, DANA, Visa, Mastercard), and a "Secure Shopping" badge.
- Footer must include: legal entity name, address, NPWP, PSE number, contact number, and links to the privacy policy and terms and conditions.

### 6.13 Badges and Labels

| Component | Background | Text | Example |
|---|---|---|---|
| Discount badge | `--color-danger-500` | white | `-17%` |
| Best Seller badge | `--color-warning-500` | navy | "Best Seller" |
| New badge | `--color-brand-500` | white | "NEW" |
| Free Shipping label | `--color-success-500` (text, 10% background) | green | "Free Shipping" |
| Original label | `--color-brand-100` | `--color-brand-700` | "100% Original" |
| Limited stock | `--color-warning-500` (text, 10% background) | amber | "3 units left" |

### 6.14 Star Rating

- Five star icons, partial fill allowed (e.g., 4.5).
- Filled star color `#F59E0B`, empty star `--color-neutral-200`.
- Numeric value next to the stars, review count in parentheses.
- Interactive when writing a review: 44 px touch area per star.

### 6.15 Inputs and Forms

- 44 px height, `radius-md`, 1 px `--color-neutral-200` border.
- Label above the input, `body-sm` bold.
- Focus state: `--color-brand-500` border with a 3 px `--color-brand-100` ring.
- Error state: `--color-danger-500` border and message below the input.
- Phone input uses a fixed `+62` prefix and validates the `8xx` format without a leading 0.
- Postal code input with district autocomplete.
- Rupiah input shows thousands separators while typing.

### 6.16 Modal, Drawer, and Toast

- Modal: 480 px wide on desktop, full screen on mobile with a close button at the top left. Focus is trapped inside the modal and returns to the trigger on close.
- Cart drawer: slides in from the right, 400 px wide on desktop, full screen on mobile.
- Toast: top right (desktop) or top center (mobile), shown for 4 seconds, with a "View" button when relevant.

### 6.17 Skeletons and Empty States

- Skeletons match the shape of the real component, with a 1.2 second shimmer animation.
- Empty states include a simple illustration, a short title, a one-sentence description, and one action button. Example: "Your cart is empty. Start shopping!"

## 7. Page Patterns

### 7.1 Catalog Page

- Desktop: 260 px filter sidebar on the left, product grid on the right.
- Mobile: a "Filter" button opens a bottom sheet with an "Apply" button.
- Sorting bar above the grid, with result count: "1,245 products".
- Active filter chips below the sorting bar, with a "Clear all" button.

### 7.2 Product Detail Page

- Two columns on desktop: gallery (left, 55%) and information (right, 45%).
- On mobile: gallery on top, information below, and a sticky buy bar at the bottom with price and button.
- Information order: name, rating, price, variants, stock, estimated shipping, buy buttons, authenticity and warranty labels, then tabs for specifications, description, reviews, and Q&A.

### 7.3 Cart and Checkout

- Cart: item list on the left, summary on the right (desktop) or below (mobile).
- Checkout is split into numbered steps: Address, Shipping, Payment, Review. Each step can be reopened.
- Order summary stays visible on desktop and can be collapsed on mobile.

### 7.4 Account Page

- Left menu on desktop with Profile, Orders, Wishlist, Addresses, Notifications, Security.
- On mobile, the menu is a list of cards.

### 7.5 Admin Panel

- Light theme for readability of long data.
- Navy `--color-navy-900` sidebar with white text, and active items highlighted in `--color-brand-500`.
- Tables with striped rows, sortable columns, and actions in the last column.
- Date and number formats follow section 3.3.

## 8. Motion

| Token | Duration | Easing | Usage |
|---|---|---|---|
| `motion-fast` | 120 ms | `ease-out` | Small hover effects, icons. |
| `motion-base` | 200 ms | `cubic-bezier(0.2, 0, 0, 1)` | Cards, buttons, dropdowns. |
| `motion-slow` | 320 ms | `cubic-bezier(0.2, 0, 0, 1)` | Drawers, modals, banners. |

Rules:
- Only animate `transform` and `opacity`.
- Respect `prefers-reduced-motion`: disable carousel autoplay, shimmer, and scale transitions.
- No endless looping animations outside the hero and countdown.

## 9. Accessibility

- All product images have an `alt` containing the product name and variant. Decorative images use `alt=""`.
- Full keyboard navigation. Focus order follows the visual order.
- Focus is visible on all interactive elements (2 px ring).
- Icons without text must have an `aria-label` (e.g., heart icon: "Add to wishlist").
- Important status changes (out of stock, payment successful) are announced with `aria-live`.
- Carousels have a pause button and can be navigated with the keyboard.
- Flash sale countdowns must not be the only deadline information. Also show the end date and time as text.
- Color is not the only indicator. Out-of-stock uses text and overlay, not just red color.
- Touch targets are at least 44 × 44 px.

## 10. Responsiveness and Frontend Technical Notes

- Mobile-first approach with `min-width` media queries.
- Use CSS variables for all tokens in sections 2 to 4. Do not write color values directly in components.
- Product images use `srcset` and WebP or AVIF format, with `loading="lazy"` for images outside the initial viewport.
- Inter is loaded with `font-display: swap` and Latin plus Latin Extended subsets.
- Components are written as an internal library (e.g., Button, ProductCard, PriceTag, RatingStars) documented in Storybook. The library lives in `shared/ui`, so both storefront and admin use the same components.
- Dark mode is not part of release 1. The token structure is prepared so dark mode can be added later.

## 11. Content and Microcopy

Button and message text should be short, clear, and polite. Start with a verb.

The UI copy is in Bahasa Indonesia. The table below shows the Indonesian text and its English meaning.

| Context | Recommended text | Avoid | Meaning |
|---|---|---|---|
| Buy button | Beli Sekarang | Klik Di Sini | Buy Now / Click Here |
| Add to cart | Tambah ke Keranjang | Masukkan | Add to Cart / Insert |
| Out of stock | Stok Habis | Tidak Tersedia (ambiguous) | Out of Stock / Unavailable |
| Free shipping | Gratis Ongkir | Free Ongkir (mixed language) | Free Shipping |
| Payment error | Pembayaran belum berhasil. Coba metode lain atau hubungi bantuan. | Error 500 | Payment not successful. Try another method or contact support. |
| Empty cart | Keranjang kamu masih kosong. | Cart is empty | Your cart is still empty. |
| Success | Pesanan kamu berhasil dibuat. | Success! | Your order was created successfully. |

Use "kamu" (informal you) for users and avoid overly formal greetings. For official messages such as policies and invoices, use "Anda" (formal you). Consistent terms: Keranjang (Cart), Wishlist, Checkout, Pesanan (Order), Resi (tracking number), Kurir (courier), Retur (return), Garansi (warranty).

## 12. Component Release Checklist

- [ ] Uses color and spacing tokens, not hard-coded values.
- [ ] Meets WCAG AA contrast.
- [ ] Touch targets at least 44 px on mobile.
- [ ] Hover, focus, active, disabled, loading, and error states tested.
- [ ] IDR and date formats match section 3.3.
- [ ] Tested with screen readers (VoiceOver and TalkBack) for main components.
- [ ] Text does not truncate at 360 px width with 200% font size.
- [ ] Storybook documentation updated.

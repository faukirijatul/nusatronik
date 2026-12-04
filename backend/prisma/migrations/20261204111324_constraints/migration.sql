-- Constraints that Prisma schema cannot express (see docs/DATABASE.md sections 3.1, 6.2, 5.x, 12, 13, 14, 16, 23).

-- Stock must never oversell (last line of defense).
ALTER TABLE "stock_levels" ADD CONSTRAINT "stock_levels_on_hand_check" CHECK ("on_hand" >= 0);
ALTER TABLE "stock_levels" ADD CONSTRAINT "stock_levels_reserved_check" CHECK ("reserved" >= 0);
ALTER TABLE "stock_levels" ADD CONSTRAINT "stock_levels_reserved_lte_on_hand_check" CHECK ("reserved" <= "on_hand");

-- Prices.
ALTER TABLE "variants" ADD CONSTRAINT "variants_price_check" CHECK ("price" >= 0);
ALTER TABLE "variants" ADD CONSTRAINT "variants_compare_at_price_check" CHECK ("compare_at_price" IS NULL OR "compare_at_price" > "price");

-- Order totals must add up.
ALTER TABLE "orders" ADD CONSTRAINT "orders_grand_total_check" CHECK (
  "grand_total" = "subtotal" - "discount_total" + "shipping_fee" - "shipping_discount" + "service_fee" + "tax_total"
);

-- Review rating is 1 to 5.
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_rating_check" CHECK ("rating" BETWEEN 1 AND 5);

-- Voucher codes are stored uppercase.
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_code_upper_check" CHECK ("code" = upper("code"));

-- Users: email is case-insensitive and unique among active accounts; phone likewise.
-- Application code must store lowercased emails (CITEXT is not used).
CREATE UNIQUE INDEX "users_lower_email_active_key" ON "users" (lower("email")) WHERE "deleted_at" IS NULL AND "email" IS NOT NULL;
CREATE UNIQUE INDEX "users_phone_active_key" ON "users" ("phone") WHERE "deleted_at" IS NULL AND "phone" IS NOT NULL;

-- A product has at most one primary category.
CREATE UNIQUE INDEX "product_categories_one_primary_key" ON "product_categories" ("product_id") WHERE "is_primary";
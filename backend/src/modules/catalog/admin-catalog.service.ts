import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import {
  ActorType,
  AttributeValueType,
  ProductCondition,
  ProductStatus,
  WarrantyType,
} from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { conflict, notFound, unprocessable, validationError } from './catalog.errors';
import {
  presentCategory,
  presentProduct,
  presentVariant,
  productDetailInclude,
  type ProductDetail,
} from './catalog.presenter';
import * as v from './catalog.validation';
import type { Body } from './catalog.validation';

export interface CatalogActor {
  userId: string;
  ipAddress: string | null;
}

type Tx = Prisma.TransactionClient;

const VERSION_CONFLICT = 'Variant data has changed. Reload and try again.';
const MAX_ATTRIBUTES_PER_PRODUCT = 100;

@Injectable()
export class AdminCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  // Categories

  async createCategory(body: Body, actor: CatalogActor) {
    const name = v.requiredString(body, 'name', 120);
    const slug = v.requiredSlug(body, 'slug');
    const parentId = v.optionalUuid(body, 'parent_id');
    const iconUrl = v.optionalHttpsUrl(body, 'icon_url');
    const sortOrder = v.optionalInt(body, 'sort_order', 0, 10000);
    const isVisible = v.optionalBoolean(body, 'is_visible');
    const filterSchema = optionalFilterSchema(body);

    return this.write('Category slug is already in use.', async (tx) => {
      if (parentId) await assertParentCategory(tx, parentId, undefined);

      const category = await tx.category.create({
        data: {
          name,
          slug,
          parentId: parentId ?? null,
          iconUrl: iconUrl ?? null,
          sortOrder: sortOrder ?? 0,
          isVisible: isVisible ?? true,
          filterSchema,
        },
      });
      await audit(tx, actor, 'category.create', 'category', category.id, {
        after: presentCategory(category),
      });
      return presentCategory(category);
    });
  }

  async updateCategory(id: string, body: Body, actor: CatalogActor) {
    const name = notNull(v.optionalString(body, 'name', 120), 'name');
    const slug = v.optionalSlug(body, 'slug');
    const parentId = v.optionalUuid(body, 'parent_id');
    const iconUrl = v.optionalHttpsUrl(body, 'icon_url');
    const sortOrder = v.optionalInt(body, 'sort_order', 0, 10000);
    const isVisible = v.optionalBoolean(body, 'is_visible');
    const filterSchema = optionalFilterSchema(body);

    return this.write('Category slug is already in use.', async (tx) => {
      const current = await tx.category.findUnique({ where: { id } });
      if (!current) throw notFound('Category');
      if (parentId) await assertParentCategory(tx, parentId, id);

      const updated = await tx.category.update({
        where: { id },
        data: {
          name,
          slug,
          parentId,
          iconUrl,
          sortOrder: sortOrder ?? undefined,
          isVisible,
          filterSchema,
        },
      });
      await audit(tx, actor, 'category.update', 'category', id, {
        before: presentCategory(current),
        after: presentCategory(updated),
      });
      return presentCategory(updated);
    });
  }

  // Attribute definitions

  async createAttributeDefinition(body: Body, actor: CatalogActor) {
    const key = v.optionalKey(body, 'key');
    if (key === undefined) throw validationError('key', 'key is required.');
    const label = v.requiredString(body, 'label', 120);
    const valueType = v.requiredEnum(body, 'value_type', Object.values(AttributeValueType));
    const unit = v.optionalString(body, 'unit', 20);
    const isFilterable = v.optionalBoolean(body, 'is_filterable');
    const sortOrder = v.optionalInt(body, 'sort_order', 0, 10000);

    return this.write('An attribute with this key already exists.', async (tx) => {
      const definition = await tx.attributeDefinition.create({
        data: {
          key,
          label,
          valueType,
          unit: unit ?? null,
          isFilterable: isFilterable ?? false,
          sortOrder: sortOrder ?? 0,
        },
      });
      await audit(tx, actor, 'attribute_definition.create', 'attribute_definition', definition.id, {
        after: definition,
      });
      return definition;
    });
  }

  // Products

  async createProduct(body: Body, actor: CatalogActor) {
    assertStatusNotProvided(body);
    const input = parseProductInput(body);
    const brandId = requiredField(input.brandId, 'brand_id');
    const categoryIds = requiredField(input.categoryIds, 'category_ids');

    return this.write('Product slug is already in use.', async (tx) => {
      await assertBrand(tx, brandId);
      await assertCategories(tx, categoryIds);

      const created = await tx.product.create({
        data: {
          brandId,
          name: requiredField(input.name, 'name'),
          slug: requiredField(input.slug, 'slug'),
          tagline: input.tagline ?? null,
          description: input.description ?? null,
          warrantyType: input.warrantyType,
          warrantyMonths: input.warrantyMonths ?? null,
          isOriginalVerified: input.isOriginalVerified,
          condition: input.condition,
          searchKeywords: input.searchKeywords ?? [],
          productCategories: { create: categoryLinks(categoryIds) },
        },
      });

      const product = await this.loadProduct(tx, created.id);
      await audit(tx, actor, 'product.create', 'product', created.id, {
        after: presentProduct(product),
      });
      return presentProduct(product);
    });
  }

  async updateProduct(id: string, body: Body, actor: CatalogActor) {
    assertStatusNotProvided(body);
    const input = parseProductInput(body);

    return this.write('Product slug is already in use.', async (tx) => {
      const before = await this.loadProduct(tx, id);
      if (input.brandId) await assertBrand(tx, input.brandId);
      if (input.categoryIds) await assertCategories(tx, input.categoryIds);

      await tx.product.update({
        where: { id },
        data: {
          name: notNull(input.name, 'name'),
          slug: input.slug,
          tagline: input.tagline,
          description: input.description,
          brandId: input.brandId,
          warrantyType: input.warrantyType,
          warrantyMonths: input.warrantyMonths,
          isOriginalVerified: input.isOriginalVerified,
          condition: input.condition,
          searchKeywords: input.searchKeywords ? { set: input.searchKeywords } : undefined,
          ...(input.categoryIds
            ? { productCategories: { deleteMany: {}, create: categoryLinks(input.categoryIds) } }
            : {}),
        },
      });

      const after = await this.loadProduct(tx, id);
      await audit(tx, actor, 'product.update', 'product', id, {
        before: presentProduct(before),
        after: presentProduct(after),
      });
      return presentProduct(after);
    });
  }

  async publishProduct(id: string, actor: CatalogActor) {
    return this.write(undefined, async (tx) => {
      const product = await this.loadProduct(tx, id);
      if (product.status === ProductStatus.ACTIVE) throw conflict('Product is already active.');

      const missing = incompleteReasons(product);
      if (missing.length > 0) {
        throw unprocessable(
          'PRODUCT_INCOMPLETE',
          'Product is incomplete and cannot be published.',
          missing,
        );
      }

      await tx.product.update({
        where: { id },
        data: { status: ProductStatus.ACTIVE, publishedAt: product.publishedAt ?? new Date() },
      });
      const after = await this.loadProduct(tx, id);
      await audit(tx, actor, 'product.publish', 'product', id, {
        before: presentProduct(product),
        after: presentProduct(after),
      });
      return presentProduct(after);
    });
  }

  async archiveProduct(id: string, actor: CatalogActor) {
    return this.write(undefined, async (tx) => {
      const before = await this.loadProduct(tx, id);
      if (before.status === ProductStatus.ARCHIVED) throw conflict('Product is already archived.');

      await tx.product.update({ where: { id }, data: { status: ProductStatus.ARCHIVED } });
      const after = await this.loadProduct(tx, id);
      await audit(tx, actor, 'product.archive', 'product', id, {
        before: presentProduct(before),
        after: presentProduct(after),
      });
      return presentProduct(after);
    });
  }

  // Replaces every attribute of the product. Values must match the definition's value type.
  async replaceProductAttributes(id: string, body: Body, actor: CatalogActor) {
    const items = body.attributes;
    if (!Array.isArray(items) || items.length > MAX_ATTRIBUTES_PER_PRODUCT) {
      throw validationError(
        'attributes',
        `attributes must be a list with at most ${MAX_ATTRIBUTES_PER_PRODUCT} items.`,
      );
    }
    const inputs = items.map((item, index) => {
      const entry = v.parseBody(item);
      const key = v.optionalKey(entry, 'key');
      if (key === undefined) throw validationError(`attributes[${index}].key`, 'key is required.');
      return { key, value: entry.value, unit: v.optionalString(entry, 'unit', 20) };
    });
    if (new Set(inputs.map((input) => input.key)).size !== inputs.length) {
      throw validationError('attributes', 'Attributes must not contain duplicates.');
    }

    return this.write(undefined, async (tx) => {
      const before = await this.loadProduct(tx, id);
      const definitions = await tx.attributeDefinition.findMany({
        where: { key: { in: inputs.map((input) => input.key) } },
      });
      const definitionByKey = new Map(
        definitions.map((definition) => [definition.key, definition]),
      );

      const rows = inputs.map((input, index) => {
        const definition = definitionByKey.get(input.key);
        if (!definition) {
          throw validationError(
            `attributes[${index}].key`,
            `Attribute ${input.key} was not found.`,
          );
        }
        const isNumber = definition.valueType === AttributeValueType.NUMBER;
        const valid = isNumber
          ? typeof input.value === 'number' &&
            Number.isFinite(input.value) &&
            Math.abs(input.value) < 1e9
          : typeof input.value === 'string' && input.value.length <= 1000;
        if (!valid) {
          throw validationError(
            `attributes[${index}].value`,
            isNumber
              ? `Value for ${input.key} must be a number.`
              : `Value for ${input.key} must be text.`,
          );
        }
        return {
          productId: id,
          attributeKey: input.key,
          valueText: isNumber ? null : (input.value as string),
          valueNumber: isNumber ? (input.value as number) : null,
          unit: input.unit ?? null,
        };
      });

      await tx.productAttribute.deleteMany({ where: { productId: id } });
      await tx.productAttribute.createMany({ data: rows });

      const after = await this.loadProduct(tx, id);
      await audit(tx, actor, 'product.attributes_replace', 'product', id, {
        before: presentProduct(before),
        after: presentProduct(after),
      });
      return presentProduct(after);
    });
  }

  // Variants

  async createVariant(productId: string, body: Body, actor: CatalogActor) {
    const input = parseVariantInput(body);
    const sku = requiredField(input.sku, 'sku');
    const price = requiredField(input.price, 'price');
    const weightGrams = requiredField(input.weightGrams, 'weight_grams');
    assertPricing(price, input.compareAtPrice ?? null);
    assertOrderQuantities(input.minOrderQty ?? 1, input.maxOrderQty ?? null);

    return this.write('SKU is already in use.', async (tx) => {
      await this.loadProduct(tx, productId);

      const variant = await tx.variant.create({
        data: {
          productId,
          sku,
          barcode: input.barcode ?? null,
          optionValues: (input.optionValues ?? {}) as Prisma.InputJsonObject,
          price,
          compareAtPrice: input.compareAtPrice ?? null,
          weightGrams,
          lengthMm: input.lengthMm ?? null,
          widthMm: input.widthMm ?? null,
          heightMm: input.heightMm ?? null,
          minOrderQty: input.minOrderQty ?? 1,
          maxOrderQty: input.maxOrderQty ?? null,
          isActive: input.isActive ?? true,
        },
      });
      await audit(tx, actor, 'variant.create', 'variant', variant.id, {
        after: presentVariant(variant),
      });
      return presentVariant(variant);
    });
  }

  // Uses optimistic locking: the client sends the `version` it read. A mismatch returns 409.
  // A price change is recorded in price_history.
  async updateVariant(id: string, body: Body, actor: CatalogActor) {
    const version = v.requiredInt(body, 'version', 1, Number.MAX_SAFE_INTEGER);
    const input = parseVariantInput(body);

    return this.write('SKU is already in use.', async (tx) => {
      const current = await tx.variant.findUnique({
        where: { id },
        include: { product: { select: { deletedAt: true } } },
      });
      if (!current || current.product.deletedAt) throw notFound('Variant');
      if (current.version !== version) throw conflict(VERSION_CONFLICT);

      const price = input.price ?? current.price;
      const compareAtPrice =
        input.compareAtPrice !== undefined ? input.compareAtPrice : current.compareAtPrice;
      assertPricing(price, compareAtPrice);
      assertOrderQuantities(
        input.minOrderQty ?? current.minOrderQty,
        input.maxOrderQty !== undefined ? input.maxOrderQty : current.maxOrderQty,
      );

      const priceUpdate = notNull(input.price, 'price');
      const result = await tx.variant.updateMany({
        where: { id, version },
        data: {
          sku: notNull(input.sku, 'sku'),
          barcode: input.barcode,
          optionValues: input.optionValues as Prisma.InputJsonObject | undefined,
          price: priceUpdate,
          compareAtPrice: input.compareAtPrice,
          weightGrams: input.weightGrams ?? undefined,
          lengthMm: input.lengthMm,
          widthMm: input.widthMm,
          heightMm: input.heightMm,
          minOrderQty: input.minOrderQty ?? undefined,
          maxOrderQty: input.maxOrderQty,
          isActive: input.isActive,
          version: { increment: 1 },
        },
      });
      if (result.count === 0) throw conflict(VERSION_CONFLICT);

      if (priceUpdate !== undefined && priceUpdate !== current.price) {
        await tx.priceHistory.create({
          data: {
            variantId: id,
            oldPrice: current.price,
            newPrice: priceUpdate,
            changedById: actor.userId,
            reason: input.reason ?? null,
            effectiveAt: new Date(),
          },
        });
      }

      const updated = await tx.variant.findUniqueOrThrow({ where: { id } });
      await audit(tx, actor, 'variant.update', 'variant', id, {
        before: presentVariant(current),
        after: presentVariant(updated),
      });
      return presentVariant(updated);
    });
  }

  // Images

  async addProductImage(productId: string, body: Body, actor: CatalogActor) {
    const url = v.requiredHttpsUrl(body, 'url');
    const altText = v.optionalString(body, 'alt_text', 255);
    const variantId = v.optionalUuid(body, 'variant_id');
    const width = v.optionalInt(body, 'width', 1, 20000, true);
    const height = v.optionalInt(body, 'height', 1, 20000, true);
    const sortOrder = v.optionalInt(body, 'sort_order', 0, 1000);
    const isPrimary = v.optionalBoolean(body, 'is_primary');

    return this.write(undefined, async (tx) => {
      await this.loadProduct(tx, productId);
      if (variantId) {
        const variant = await tx.variant.findFirst({
          where: { id: variantId, productId },
          select: { id: true },
        });
        if (!variant) {
          throw validationError('variant_id', 'Variant was not found on this product.');
        }
      }
      if (isPrimary) {
        await tx.productImage.updateMany({
          where: { productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      const image = await tx.productImage.create({
        data: {
          productId,
          variantId: variantId ?? null,
          url,
          altText: altText ?? null,
          width: width ?? null,
          height: height ?? null,
          sortOrder: sortOrder ?? 0,
          isPrimary: isPrimary ?? false,
        },
      });
      await audit(tx, actor, 'product_image.create', 'product_image', image.id, { after: image });

      return presentProduct(await this.loadProduct(tx, productId));
    });
  }

  async deleteProductImage(id: string, actor: CatalogActor) {
    return this.write(undefined, async (tx) => {
      const image = await tx.productImage.findUnique({
        where: { id },
        include: { product: { select: { deletedAt: true } } },
      });
      if (!image || image.product.deletedAt) throw notFound('Image');

      await tx.productImage.delete({ where: { id } });
      await audit(tx, actor, 'product_image.delete', 'product_image', id, { before: image });
      return { id };
    });
  }

  private async loadProduct(tx: Tx, id: string): Promise<ProductDetail> {
    const product = await tx.product.findFirst({
      where: { id, deletedAt: null },
      include: productDetailInclude,
    });
    if (!product) throw notFound('Product');
    return product;
  }

  // Runs the write in one transaction. Unique violations become 409 with `conflictMessage`.
  private async write<T>(
    conflictMessage: string | undefined,
    fn: (tx: Tx) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(fn);
    } catch (error) {
      if (
        conflictMessage &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw conflict(conflictMessage);
      }
      throw error;
    }
  }
}

async function audit(
  tx: Tx,
  actor: CatalogActor,
  action: string,
  entityType: string,
  entityId: string,
  changes: { before?: unknown; after?: unknown },
): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorType: ActorType.ADMIN,
      actorId: actor.userId,
      action,
      entityType,
      entityId,
      ipAddress: actor.ipAddress,
      before: changes.before === undefined ? undefined : toJson(changes.before),
      after: changes.after === undefined ? undefined : toJson(changes.after),
    },
  });
}

function toJson(value: unknown): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject;
}

// Keeps the parent chain free of cycles and makes sure the parent exists.
async function assertParentCategory(tx: Tx, parentId: string, categoryId: string | undefined) {
  const parent = await tx.category.findUnique({ where: { id: parentId }, select: { id: true } });
  if (!parent) throw validationError('parent_id', 'Parent category was not found.');

  let ancestorId: string | null = parentId;
  for (let depth = 0; ancestorId && depth < 100; depth += 1) {
    if (ancestorId === categoryId) {
      throw validationError('parent_id', 'Parent category cannot be one of its own descendants.');
    }
    const ancestor: { parentId: string | null } | null = await tx.category.findUnique({
      where: { id: ancestorId },
      select: { parentId: true },
    });
    ancestorId = ancestor?.parentId ?? null;
  }
}

async function assertBrand(tx: Tx, brandId: string): Promise<void> {
  const brand = await tx.brand.findUnique({ where: { id: brandId }, select: { id: true } });
  if (!brand) throw validationError('brand_id', 'Brand was not found.');
}

async function assertCategories(tx: Tx, categoryIds: string[]): Promise<void> {
  const found = await tx.category.count({ where: { id: { in: categoryIds } } });
  if (found !== categoryIds.length)
    throw validationError('category_ids', 'Category was not found.');
}

// The first category is the primary one.
function categoryLinks(categoryIds: string[]) {
  return categoryIds.map((categoryId, index) => ({ categoryId, isPrimary: index === 0 }));
}

function incompleteReasons(product: ProductDetail) {
  const reasons: { field: string; message: string }[] = [];
  if (!product.variants.some((variant) => variant.isActive)) {
    reasons.push({ field: 'variants', message: 'At least one active variant is required.' });
  }
  if (product.images.length === 0) {
    reasons.push({ field: 'images', message: 'At least one image is required.' });
  }
  if (product.productCategories.length === 0) {
    reasons.push({ field: 'category_ids', message: 'At least one category is required.' });
  }
  if (product.warrantyType === WarrantyType.NONE) {
    reasons.push({ field: 'warranty_type', message: 'Warranty type is required.' });
  }
  return reasons;
}

function assertStatusNotProvided(body: Body): void {
  if (body.status !== undefined) {
    throw validationError(
      'status',
      'Product status can only be changed through the publish or archive endpoints.',
    );
  }
}

function parseProductInput(body: Body) {
  return {
    name: v.optionalString(body, 'name', 255),
    slug: v.optionalSlug(body, 'slug', 280),
    tagline: v.optionalString(body, 'tagline', 160),
    description: v.optionalString(body, 'description', 10000),
    brandId: notNull(v.optionalUuid(body, 'brand_id'), 'brand_id'),
    categoryIds:
      body.category_ids === undefined ? undefined : v.requiredUuidArray(body, 'category_ids'),
    warrantyType: v.optionalEnum(body, 'warranty_type', Object.values(WarrantyType)),
    warrantyMonths: v.optionalInt(body, 'warranty_months', 0, 240, true),
    isOriginalVerified: v.optionalBoolean(body, 'is_original_verified'),
    condition: v.optionalEnum(body, 'condition', Object.values(ProductCondition)),
    searchKeywords: v.optionalStringArray(body, 'search_keywords', 60),
  };
}

function parseVariantInput(body: Body) {
  return {
    sku: v.optionalString(body, 'sku', 64),
    barcode: v.optionalString(body, 'barcode', 32),
    optionValues: v.optionalJsonObject(body, 'option_values'),
    price: v.optionalPrice(body, 'price'),
    compareAtPrice: v.optionalPrice(body, 'compare_at_price', true),
    weightGrams: v.optionalInt(body, 'weight_grams', 0, 1_000_000),
    lengthMm: v.optionalInt(body, 'length_mm', 1, 10_000, true),
    widthMm: v.optionalInt(body, 'width_mm', 1, 10_000, true),
    heightMm: v.optionalInt(body, 'height_mm', 1, 10_000, true),
    minOrderQty: v.optionalInt(body, 'min_order_qty', 1, 1000),
    maxOrderQty: v.optionalInt(body, 'max_order_qty', 1, 100_000, true),
    isActive: v.optionalBoolean(body, 'is_active'),
    reason: v.optionalString(body, 'price_change_reason', 255),
  };
}

function assertPricing(price: bigint, compareAtPrice: bigint | null): void {
  if (price <= 0n) throw validationError('price', 'price must be greater than 0.');
  if (compareAtPrice !== null && compareAtPrice < price) {
    throw validationError('compare_at_price', 'compare_at_price must not be less than price.');
  }
}

function assertOrderQuantities(minOrderQty: number, maxOrderQty: number | null): void {
  if (maxOrderQty !== null && maxOrderQty < minOrderQty) {
    throw validationError('max_order_qty', 'max_order_qty must not be less than min_order_qty.');
  }
}

function optionalFilterSchema(body: Body): Prisma.InputJsonArray | undefined {
  const value = body.filter_schema;
  if (value === undefined) return undefined;
  if (!Array.isArray(value))
    throw validationError('filter_schema', 'filter_schema must be a list.');
  return value as Prisma.InputJsonArray;
}

// For updates: `null` means the caller tried to clear a required field.
function notNull<T>(value: T | null | undefined, field: string): T | undefined {
  if (value === null) throw validationError(field, `${field} is required.`);
  return value ?? undefined;
}

function requiredField<T>(value: T | null | undefined, field: string): T {
  if (value === undefined || value === null) throw validationError(field, `${field} is required.`);
  return value;
}

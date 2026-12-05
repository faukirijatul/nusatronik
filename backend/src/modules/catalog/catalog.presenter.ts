import type { Prisma, Variant } from '../../generated/prisma/client';

export const productDetailInclude = {
  brand: { select: { name: true, slug: true } },
  productCategories: {
    include: { category: { select: { id: true, name: true, slug: true } } },
    orderBy: [{ isPrimary: 'desc' }, { category: { sortOrder: 'asc' } }],
  },
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
  attributes: {
    include: { definition: true },
    orderBy: { definition: { sortOrder: 'asc' } },
  },
  variants: { orderBy: { sku: 'asc' } },
} satisfies Prisma.ProductInclude;

export type ProductDetail = Prisma.ProductGetPayload<{ include: typeof productDetailInclude }>;

type CategoryRow = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  iconUrl: string | null;
  sortOrder: number;
  isVisible: boolean;
};

export function presentCategory(category: CategoryRow) {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    parent_id: category.parentId,
    icon_url: category.iconUrl,
    sort_order: category.sortOrder,
    is_visible: category.isVisible,
  };
}

// Rupiah fits safely in a JS number, so BigInt prices are converted for JSON.
export function presentProduct(product: ProductDetail) {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    tagline: product.tagline,
    description: product.description,
    status: product.status,
    condition: product.condition,
    is_original_verified: product.isOriginalVerified,
    search_keywords: product.searchKeywords,
    published_at: product.publishedAt?.toISOString() ?? null,
    brand: { name: product.brand.name, slug: product.brand.slug },
    warranty: { type: product.warrantyType, months: product.warrantyMonths },
    categories: product.productCategories.map((link) => ({
      id: link.category.id,
      name: link.category.name,
      slug: link.category.slug,
      is_primary: link.isPrimary,
    })),
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      alt: image.altText,
      variant_id: image.variantId,
      width: image.width,
      height: image.height,
      sort_order: image.sortOrder,
      is_primary: image.isPrimary,
    })),
    attributes: product.attributes.map((attribute) => ({
      key: attribute.attributeKey,
      label: attribute.definition.label,
      value: attribute.valueText ?? attribute.valueNumber?.toNumber() ?? null,
      unit: attribute.unit ?? attribute.definition.unit,
    })),
    variants: product.variants.map(presentVariant),
  };
}

export function presentVariant(variant: Variant) {
  return {
    id: variant.id,
    sku: variant.sku,
    barcode: variant.barcode,
    option_values: variant.optionValues,
    price: {
      amount: Number(variant.price),
      compare_at: variant.compareAtPrice === null ? null : Number(variant.compareAtPrice),
      currency: 'IDR',
    },
    weight_grams: variant.weightGrams,
    dimensions_mm: {
      length: variant.lengthMm,
      width: variant.widthMm,
      height: variant.heightMm,
    },
    min_order_qty: variant.minOrderQty,
    max_order_qty: variant.maxOrderQty,
    is_active: variant.isActive,
    version: variant.version,
  };
}

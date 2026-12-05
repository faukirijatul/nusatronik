import { Injectable } from '@nestjs/common';
import { ProductStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { notFound } from './catalog.errors';
import { presentCategory, presentProduct, productDetailInclude } from './catalog.presenter';

const categorySelect = {
  id: true,
  parentId: true,
  name: true,
  slug: true,
  iconUrl: true,
  sortOrder: true,
  isVisible: true,
} as const;

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  // Builds the tree from visible categories only. A hidden category hides its whole subtree.
  async listCategories() {
    const categories = await this.prisma.category.findMany({
      where: { isVisible: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: categorySelect,
    });

    const nodes = new Map(
      categories.map((category) => [
        category.id,
        { ...presentCategory(category), children: [] as unknown[] },
      ]),
    );
    const roots: unknown[] = [];
    for (const category of categories) {
      const node = nodes.get(category.id)!;
      if (category.parentId === null) {
        roots.push(node);
      } else {
        nodes.get(category.parentId)?.children.push(node);
      }
    }
    return roots;
  }

  async getCategory(slug: string) {
    const category = await this.prisma.category.findFirst({
      where: { slug, isVisible: true },
      select: { ...categorySelect, filterSchema: true },
    });
    if (!category) throw notFound('Category');

    const children = await this.prisma.category.findMany({
      where: { parentId: category.id, isVisible: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: categorySelect,
    });

    return {
      ...presentCategory(category),
      filters: category.filterSchema ?? [],
      children: children.map(presentCategory),
    };
  }

  async getProduct(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: ProductStatus.ACTIVE, deletedAt: null },
      include: {
        ...productDetailInclude,
        variants: { where: { isActive: true }, orderBy: { sku: 'asc' } },
      },
    });
    if (!product) throw notFound('Product');
    return presentProduct(product);
  }
}

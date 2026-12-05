import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CatalogService } from './catalog.service';

const slugParam = ApiParam({
  name: 'slug',
  description: 'URL-friendly identifier, for example `smartphones`.',
  example: 'smartphones',
});

@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  @ApiOperation({
    summary: 'List active categories as a tree',
    description: 'Returns the active categories. Child categories are nested under their parent.',
  })
  @ApiOkResponse({ description: 'Category tree.' })
  async listCategories() {
    return { data: await this.catalog.listCategories() };
  }

  @Get('categories/:slug')
  @slugParam
  @ApiOperation({
    summary: 'Get a category with its filters and children',
    description: 'Returns one active category, its filterable attributes, and its direct children.',
  })
  @ApiOkResponse({ description: 'Category detail.' })
  @ApiNotFoundResponse({ description: 'No active category with this slug.' })
  async getCategory(@Param('slug') slug: string) {
    return { data: await this.catalog.getCategory(slug) };
  }

  @Get('products/:slug')
  @slugParam
  @ApiOperation({
    summary: 'Get an active product with its variants and images',
    description: 'Returns one published product with its variants, images, and attributes.',
  })
  @ApiOkResponse({ description: 'Product detail.' })
  @ApiNotFoundResponse({ description: 'No active product with this slug.' })
  async getProduct(@Param('slug') slug: string) {
    return { data: await this.catalog.getProduct(slug) };
  }
}

import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CatalogService } from './catalog.service';

@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  @ApiOperation({ summary: 'Daftar kategori aktif dalam bentuk pohon' })
  async listCategories() {
    return { data: await this.catalog.listCategories() };
  }

  @Get('categories/:slug')
  @ApiOperation({ summary: 'Detail kategori beserta filter dan anak kategori' })
  async getCategory(@Param('slug') slug: string) {
    return { data: await this.catalog.getCategory(slug) };
  }

  @Get('products/:slug')
  @ApiOperation({ summary: 'Detail produk aktif beserta varian dan gambar' })
  async getProduct(@Param('slug') slug: string) {
    return { data: await this.catalog.getProduct(slug) };
  }
}

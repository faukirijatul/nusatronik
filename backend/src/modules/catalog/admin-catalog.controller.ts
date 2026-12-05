import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Ip,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../identity/permission.guard';
import { PermissionGuard, RequirePermissions } from '../identity/permission.guard';
import { AdminCatalogService, CatalogActor } from './admin-catalog.service';
import type { Body as JsonBody } from './catalog.validation';

@ApiTags('admin-catalog')
@Controller('admin/v1')
@UseGuards(PermissionGuard)
@RequirePermissions('product.write')
export class AdminCatalogController {
  constructor(private readonly admin: AdminCatalogService) {}

  @Post('categories')
  @ApiOperation({ summary: 'Buat kategori' })
  async createCategory(
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createCategory(body ?? {}, actor(req, ip)) };
  }

  @Patch('categories/:id')
  @ApiOperation({ summary: 'Ubah kategori' })
  async updateCategory(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.updateCategory(id, body ?? {}, actor(req, ip)) };
  }

  @Post('attribute-definitions')
  @ApiOperation({ summary: 'Buat definisi atribut produk' })
  async createAttributeDefinition(
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createAttributeDefinition(body ?? {}, actor(req, ip)) };
  }

  @Post('products')
  @ApiOperation({ summary: 'Buat produk (status DRAFT)' })
  async createProduct(
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createProduct(body ?? {}, actor(req, ip)) };
  }

  @Patch('products/:id')
  @ApiOperation({ summary: 'Ubah data produk' })
  async updateProduct(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.updateProduct(id, body ?? {}, actor(req, ip)) };
  }

  @Post('products/:id/publish')
  @HttpCode(200)
  @ApiOperation({ summary: 'Terbitkan produk setelah kelengkapan data terpenuhi' })
  async publishProduct(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.publishProduct(id, actor(req, ip)) };
  }

  @Post('products/:id/archive')
  @HttpCode(200)
  @ApiOperation({ summary: 'Arsipkan produk' })
  async archiveProduct(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.archiveProduct(id, actor(req, ip)) };
  }

  @Put('products/:id/attributes')
  @ApiOperation({ summary: 'Ganti seluruh nilai atribut produk' })
  async replaceProductAttributes(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.replaceProductAttributes(id, body ?? {}, actor(req, ip)) };
  }

  @Post('products/:id/variants')
  @ApiOperation({ summary: 'Tambah varian ke produk' })
  async createVariant(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createVariant(id, body ?? {}, actor(req, ip)) };
  }

  @Patch('variants/:id')
  @ApiOperation({ summary: 'Ubah varian (wajib menyertakan version untuk optimistic locking)' })
  async updateVariant(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.updateVariant(id, body ?? {}, actor(req, ip)) };
  }

  @Post('products/:id/images')
  @ApiOperation({ summary: 'Tambah gambar produk atau varian' })
  async addProductImage(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.addProductImage(id, body ?? {}, actor(req, ip)) };
  }

  @Delete('images/:id')
  @ApiOperation({ summary: 'Hapus gambar produk' })
  async deleteProductImage(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.deleteProductImage(id, actor(req, ip)) };
  }
}

function actor(req: AuthenticatedRequest, ip: string): CatalogActor {
  return { userId: req.user.id, ipAddress: ip };
}

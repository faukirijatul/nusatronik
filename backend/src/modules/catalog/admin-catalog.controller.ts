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
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { bool, choice, httpsUrl, int, jsonBody, list, str, uuid } from '../../docs/api-schema';
import type { AuthenticatedRequest } from '../identity/permission.guard';
import { PermissionGuard, RequirePermissions } from '../identity/permission.guard';
import { AdminCatalogService, CatalogActor } from './admin-catalog.service';
import type { Body as JsonBody } from './catalog.validation';

const idParam = (entity: string) => ApiParam({ name: 'id', description: `${entity} ID (UUID).` });

const categoryFields = {
  name: str('Category name.'),
  slug: str('Unique URL-friendly slug.'),
  parent_id: uuid('Parent category ID. Omit for a top-level category.'),
  icon_url: httpsUrl('Icon image URL. Must use https.'),
  sort_order: int('Display order, from 0 to 10000.', { minimum: 0, maximum: 10000 }),
  is_visible: bool('Whether the category is shown in the storefront.'),
  filter_schema: list('Filter definitions shown on the category page.', { type: 'object' }),
};

const attributeDefinitionFields = {
  key: str('Unique attribute key, for example `ram_gb`.'),
  label: str('Display label.'),
  value_type: choice('Type of the attribute value.', ['TEXT', 'NUMBER']),
  unit: str('Unit of measure, for example `GB`.', { maxLength: 20 }),
  is_filterable: bool('Whether shoppers can filter by this attribute.'),
  sort_order: int('Display order.'),
};

const productFields = {
  name: str('Product name.'),
  slug: str('Unique URL-friendly slug.'),
  brand_id: uuid('Brand ID.'),
  category_ids: list('Category IDs. At least one is required.', uuid('Category ID.')),
  tagline: str('Short marketing line.', { maxLength: 160 }),
  description: str('Product description.', { maxLength: 10000 }),
  warranty_type: choice('Warranty type.', ['OFFICIAL', 'INTERNATIONAL', 'STORE', 'NONE']),
  warranty_months: int('Warranty length in months, from 0 to 240.', {
    minimum: 0,
    maximum: 240,
    nullable: true,
  }),
  is_original_verified: bool('Whether the product is verified as original.'),
  condition: choice('Product condition.', ['NEW', 'REFURB']),
  search_keywords: list('Extra search terms.', str('Search term.', { maxLength: 60 })),
};

const variantFields = {
  sku: str('Stock keeping unit. Must be unique.'),
  price: int('Price in Rupiah. Must be greater than 0.', { minimum: 1 }),
  compare_at_price: int('Original price shown as strikethrough. Must be at least `price`.', {
    nullable: true,
  }),
  weight_grams: int('Weight in grams, from 0 to 1000000.', { minimum: 0, maximum: 1000000 }),
  length_mm: int('Length in millimeters, from 1 to 10000.', {
    minimum: 1,
    maximum: 10000,
    nullable: true,
  }),
  width_mm: int('Width in millimeters, from 1 to 10000.', {
    minimum: 1,
    maximum: 10000,
    nullable: true,
  }),
  height_mm: int('Height in millimeters, from 1 to 10000.', {
    minimum: 1,
    maximum: 10000,
    nullable: true,
  }),
  barcode: str('Barcode, up to 32 characters.', { maxLength: 32 }),
  option_values: {
    type: 'object',
    description: 'Variant options, for example `{"color": "Black"}`.',
  },
  min_order_qty: int('Minimum order quantity, from 1 to 1000.', { minimum: 1, maximum: 1000 }),
  max_order_qty: int('Maximum order quantity, from 1 to 100000.', {
    minimum: 1,
    maximum: 100000,
    nullable: true,
  }),
  is_active: bool('Whether the variant can be sold.'),
};

const imageFields = {
  url: httpsUrl('Image URL. Must use https.'),
  alt_text: str('Alternative text.', { maxLength: 255 }),
  variant_id: uuid('Variant the image belongs to. Omit for a product-level image.'),
  width: int('Image width in pixels, from 1 to 20000.', {
    minimum: 1,
    maximum: 20000,
    nullable: true,
  }),
  height: int('Image height in pixels, from 1 to 20000.', {
    minimum: 1,
    maximum: 20000,
    nullable: true,
  }),
  sort_order: int('Display order, from 0 to 1000.', { minimum: 0, maximum: 1000 }),
  is_primary: bool('Whether this is the primary image.'),
};

@ApiTags('admin-catalog')
@ApiUnauthorizedResponse({ description: 'Missing, invalid, or expired access token.' })
@ApiForbiddenResponse({ description: 'The account is not active or lacks product.write.' })
@Controller('admin/v1')
@UseGuards(PermissionGuard)
@RequirePermissions('product.write')
export class AdminCatalogController {
  constructor(private readonly admin: AdminCatalogService) {}

  @Post('categories')
  @ApiOperation({ summary: 'Create a category' })
  @jsonBody(categoryFields, ['name', 'slug'])
  @ApiCreatedResponse({ description: 'Category created.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  @ApiConflictResponse({ description: 'A category with this slug already exists.' })
  async createCategory(
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createCategory(body ?? {}, actor(req, ip)) };
  }

  @Patch('categories/:id')
  @ApiOperation({ summary: 'Update a category' })
  @idParam('Category')
  @jsonBody(categoryFields)
  @ApiOkResponse({ description: 'Category updated.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  @ApiNotFoundResponse({ description: 'Category not found.' })
  @ApiConflictResponse({ description: 'A category with this slug already exists.' })
  async updateCategory(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.updateCategory(id, body ?? {}, actor(req, ip)) };
  }

  @Post('attribute-definitions')
  @ApiOperation({ summary: 'Create an attribute definition' })
  @jsonBody(attributeDefinitionFields, ['key', 'label', 'value_type'])
  @ApiCreatedResponse({ description: 'Attribute definition created.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  async createAttributeDefinition(
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createAttributeDefinition(body ?? {}, actor(req, ip)) };
  }

  @Post('products')
  @ApiOperation({
    summary: 'Create a product',
    description: 'New products start as DRAFT. The status field cannot be set directly.',
  })
  @jsonBody(productFields, ['name', 'slug', 'brand_id', 'category_ids'])
  @ApiCreatedResponse({ description: 'Product created as DRAFT.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  @ApiConflictResponse({ description: 'A product with this slug already exists.' })
  async createProduct(
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createProduct(body ?? {}, actor(req, ip)) };
  }

  @Patch('products/:id')
  @ApiOperation({ summary: 'Update a product' })
  @idParam('Product')
  @jsonBody(productFields)
  @ApiOkResponse({ description: 'Product updated.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiConflictResponse({ description: 'A product with this slug already exists.' })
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
  @ApiOperation({
    summary: 'Publish a product',
    description:
      'Requires at least one active variant, one image, one category, and a warranty type other than NONE.',
  })
  @idParam('Product')
  @ApiOkResponse({ description: 'Product published.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiConflictResponse({ description: 'Product is already active.' })
  @ApiUnprocessableEntityResponse({
    description: 'Product data is incomplete. Error code: PRODUCT_INCOMPLETE.',
  })
  async publishProduct(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.publishProduct(id, actor(req, ip)) };
  }

  @Post('products/:id/archive')
  @HttpCode(200)
  @ApiOperation({ summary: 'Archive a product' })
  @idParam('Product')
  @ApiOkResponse({ description: 'Product archived.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiConflictResponse({ description: 'Product is already archived.' })
  async archiveProduct(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.archiveProduct(id, actor(req, ip)) };
  }

  @Put('products/:id/attributes')
  @ApiOperation({ summary: 'Replace all attribute values of a product' })
  @idParam('Product')
  @jsonBody(
    {
      attributes: list('Attribute values. Keys must be unique. Maximum 100 items.', {
        type: 'object',
        properties: {
          key: str('Attribute key, for example `ram_gb`.'),
          value: {
            description: 'Attribute value. Use a number for NUMBER attributes.',
            oneOf: [{ type: 'string' }, { type: 'number' }],
          },
          unit: str('Unit of measure.'),
        },
        required: ['key'],
      }),
    },
    ['attributes'],
  )
  @ApiOkResponse({ description: 'Attributes replaced.' })
  @ApiBadRequestResponse({ description: 'Validation failed or duplicate keys.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  async replaceProductAttributes(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.replaceProductAttributes(id, body ?? {}, actor(req, ip)) };
  }

  @Post('products/:id/variants')
  @ApiOperation({ summary: 'Add a variant to a product' })
  @idParam('Product')
  @jsonBody(variantFields, ['sku', 'price', 'weight_grams'])
  @ApiCreatedResponse({ description: 'Variant created.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiConflictResponse({ description: 'A variant with this SKU already exists.' })
  async createVariant(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.createVariant(id, body ?? {}, actor(req, ip)) };
  }

  @Patch('variants/:id')
  @ApiOperation({
    summary: 'Update a variant',
    description:
      'Send the current version for optimistic locking. A mismatch returns 409 CONFLICT.',
  })
  @idParam('Variant')
  @jsonBody(
    {
      ...variantFields,
      version: int('Current version of the variant. Must be at least 1.', { minimum: 1 }),
      price_change_reason: str('Reason for the price change.', { maxLength: 255 }),
    },
    ['version'],
  )
  @ApiOkResponse({ description: 'Variant updated.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  @ApiNotFoundResponse({ description: 'Variant not found.' })
  @ApiConflictResponse({ description: 'Version mismatch.' })
  async updateVariant(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.updateVariant(id, body ?? {}, actor(req, ip)) };
  }

  @Post('products/:id/images')
  @ApiOperation({ summary: 'Add an image to a product or variant' })
  @idParam('Product')
  @jsonBody(imageFields, ['url'])
  @ApiCreatedResponse({ description: 'Image added.' })
  @ApiBadRequestResponse({ description: 'Validation failed.' })
  @ApiNotFoundResponse({ description: 'Product or variant not found.' })
  async addProductImage(
    @Param('id') id: string,
    @Body() body: JsonBody | undefined,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    return { data: await this.admin.addProductImage(id, body ?? {}, actor(req, ip)) };
  }

  @Delete('images/:id')
  @ApiOperation({ summary: 'Delete a product image' })
  @idParam('Image')
  @ApiOkResponse({ description: 'Image deleted.' })
  @ApiNotFoundResponse({ description: 'Image not found.' })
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

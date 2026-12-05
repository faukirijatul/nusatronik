import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_PATH = 'docs';

// The OpenAPI JSON is served at /docs-json. Swagger UI is served at /docs.
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Nusatronik API')
    .setDescription(
      [
        'Backend API for the Nusatronik storefront and admin panel.',
        '',
        '**How to sign in**',
        '1. Call `POST /auth/otp/request` with your email. A 6-digit code is sent to that email.',
        '2. Call `POST /auth/otp/verify` with `otp_id` and `code`.',
        '3. Copy `access_token` from the response, click **Authorize**, and paste it into the `bearer` field. Do not add the `Bearer ` prefix.',
        '',
        'Access tokens expire after 15 minutes. Call `POST /auth/refresh` to get a new one. The refresh token is stored in an httpOnly cookie that the browser sends automatically.',
        '',
        '**Response format**',
        'Successful responses are wrapped in `{ "data": ... }`. Errors use `{ "error": { "code", "message", "details" } }`.',
      ].join('\n'),
    )
    .setVersion('0.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Access token from POST /auth/otp/verify or POST /auth/google.',
      },
      'bearer',
    )
    .addCookieAuth(
      'refresh_token',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'refresh_token',
        description: 'Set by POST /auth/otp/verify and POST /auth/google. Managed by the browser.',
      },
      'refresh_token',
    )
    .addTag('auth', 'Sign in with email OTP or Google, refresh sessions, and sign out.')
    .addTag('catalog', 'Public product catalog. No authentication required.')
    .addTag(
      'admin-catalog',
      'Catalog management. Requires a bearer token with the product.write permission.',
    )
    .addTag('health', 'Service health check.')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}

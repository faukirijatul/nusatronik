import 'dotenv/config';
import './instrument';
import 'reflect-metadata';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { httpMetricsMiddleware } from './observability/metrics';
import { SentryExceptionFilter } from './observability/sentry-exception.filter';
import { setupSwagger } from './docs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.useGlobalFilters(new SentryExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
  // Credentials are required so browsers send the refresh token cookie.
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  });
  app.use(httpMetricsMiddleware);
  setupSwagger(app);
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}

bootstrap();

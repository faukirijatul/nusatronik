import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import * as Sentry from '@sentry/nestjs';

// Reports server-side failures to Sentry. Client errors (4xx HttpException) are not reported.
@Catch()
export class SentryExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const isClientError = exception instanceof HttpException && exception.getStatus() < 500;

    if (!isClientError) {
      Sentry.captureException(exception);
    }

    super.catch(exception, host);
  }
}

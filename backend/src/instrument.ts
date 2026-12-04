import * as Sentry from '@sentry/nestjs';

// Must be imported before any other application module in main.ts.
// Sentry stays disabled when SENTRY_DSN is not set (local development, tests).
const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
  });
}

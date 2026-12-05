import { HttpException } from '@nestjs/common';

export interface ErrorDetail {
  field?: string;
  [key: string]: unknown;
}

export class AuthError extends HttpException {
  constructor(status: number, code: string, message: string, details?: ErrorDetail[]) {
    super({ error: { code, message, ...(details ? { details } : {}) } }, status);
  }
}

export function validationError(field: string, message: string): AuthError {
  return new AuthError(400, 'VALIDATION_ERROR', message, [{ field, message }]);
}

export function unauthorized(message = 'Session is invalid or has expired.'): AuthError {
  return new AuthError(401, 'UNAUTHORIZED', message);
}

export function forbidden(message = 'Account is not active.'): AuthError {
  return new AuthError(403, 'FORBIDDEN', message);
}

export function gone(message: string): AuthError {
  return new AuthError(410, 'GONE', message);
}

export function deliveryFailed(
  message = 'Failed to send the OTP code. Please try again shortly.',
): AuthError {
  return new AuthError(502, 'OTP_DELIVERY_FAILED', message);
}

export function rateLimited(message: string, retryAfterSeconds: number): AuthError {
  return new AuthError(429, 'RATE_LIMITED', message, [{ retry_after: retryAfterSeconds }]);
}

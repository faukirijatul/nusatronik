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

export function unauthorized(message = 'Sesi tidak valid atau sudah berakhir.'): AuthError {
  return new AuthError(401, 'UNAUTHORIZED', message);
}

export function forbidden(message = 'Akun tidak aktif.'): AuthError {
  return new AuthError(403, 'FORBIDDEN', message);
}

export function gone(message: string): AuthError {
  return new AuthError(410, 'GONE', message);
}

export function deliveryFailed(
  message = 'Gagal mengirim kode OTP. Coba lagi beberapa saat.',
): AuthError {
  return new AuthError(502, 'OTP_DELIVERY_FAILED', message);
}

export function rateLimited(message: string, retryAfterSeconds: number): AuthError {
  return new AuthError(429, 'RATE_LIMITED', message, [{ retry_after: retryAfterSeconds }]);
}

import { HttpException } from '@nestjs/common';

export interface CatalogErrorDetail {
  field?: string;
  [key: string]: unknown;
}

export class CatalogError extends HttpException {
  constructor(status: number, code: string, message: string, details?: CatalogErrorDetail[]) {
    super({ error: { code, message, ...(details ? { details } : {}) } }, status);
  }
}

export function validationError(field: string, message: string): CatalogError {
  return new CatalogError(400, 'VALIDATION_ERROR', message, [{ field, message }]);
}

export function notFound(entity: string): CatalogError {
  return new CatalogError(404, 'NOT_FOUND', `${entity} tidak ditemukan.`);
}

export function conflict(message: string): CatalogError {
  return new CatalogError(409, 'CONFLICT', message);
}

export function unprocessable(
  code: string,
  message: string,
  details?: CatalogErrorDetail[],
): CatalogError {
  return new CatalogError(422, code, message, details);
}

import { validationError } from './catalog.errors';

export type Body = Record<string, unknown>;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEY_PATTERN = /^[a-z][a-z0-9_]*$/;

export function parseBody(value: unknown): Body {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw validationError('body', 'Request body must be a JSON object.');
  }
  return value as Body;
}

export function parseUuid(value: unknown, field: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw validationError(field, `${field} is invalid.`);
  }
  return value;
}

export function requiredString(body: Body, field: string, max: number): string {
  const value = body[field];
  if (typeof value !== 'string' || value.trim() === '') {
    throw validationError(field, `${field} is required.`);
  }
  return checkLength(value.trim(), field, max);
}

// Returns `undefined` when the field is absent and `null` when explicitly cleared.
export function optionalString(body: Body, field: string, max: number): string | null | undefined {
  const value = body[field];
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') throw validationError(field, `${field} must be a string.`);
  const trimmed = value.trim();
  return trimmed === '' ? null : checkLength(trimmed, field, max);
}

export function requiredSlug(body: Body, field: string, max = 140): string {
  return checkSlug(requiredString(body, field, max), field);
}

export function optionalSlug(body: Body, field: string, max = 140): string | undefined {
  const value = optionalString(body, field, max);
  if (value === undefined) return undefined;
  if (value === null) throw validationError(field, `${field} is required.`);
  return checkSlug(value, field);
}

export function optionalKey(body: Body, field: string): string | undefined {
  const value = optionalString(body, field, 60);
  if (value === undefined) return undefined;
  if (value === null || !KEY_PATTERN.test(value)) {
    throw validationError(
      field,
      `${field} may only contain lowercase letters, numbers, and underscores.`,
    );
  }
  return value;
}

export function requiredEnum<T extends string>(body: Body, field: string, values: readonly T[]): T {
  const value = body[field];
  if (typeof value !== 'string' || !values.includes(value as T)) {
    throw validationError(field, `${field} must be one of: ${values.join(', ')}.`);
  }
  return value as T;
}

export function optionalEnum<T extends string>(
  body: Body,
  field: string,
  values: readonly T[],
): T | undefined {
  return body[field] === undefined ? undefined : requiredEnum(body, field, values);
}

export function optionalBoolean(body: Body, field: string): boolean | undefined {
  const value = body[field];
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw validationError(field, `${field} must be true or false.`);
  return value;
}

// Integer in [min, max]. `null` is allowed only when `nullable` is set.
export function optionalInt(
  body: Body,
  field: string,
  min: number,
  max: number,
  nullable = false,
): number | null | undefined {
  const value = body[field];
  if (value === undefined) return undefined;
  if (value === null && nullable) return null;
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) {
    throw validationError(field, `${field} must be an integer between ${min} and ${max}.`);
  }
  return value as number;
}

export function requiredInt(body: Body, field: string, min: number, max: number): number {
  const value = optionalInt(body, field, min, max);
  if (value === undefined || value === null) {
    throw validationError(field, `${field} is required.`);
  }
  return value;
}

// Rupiah amounts are whole numbers. They are stored as BigInt.
export function optionalPrice(
  body: Body,
  field: string,
  nullable = false,
): bigint | null | undefined {
  const value = optionalInt(body, field, 0, Number.MAX_SAFE_INTEGER, nullable);
  if (value === undefined) return undefined;
  return value === null ? null : BigInt(value);
}

export function requiredPrice(body: Body, field: string): bigint {
  const value = optionalPrice(body, field);
  if (value === undefined) throw validationError(field, `${field} is required.`);
  if (value === null || value <= 0n)
    throw validationError(field, `${field} must be greater than 0.`);
  return value;
}

export function optionalUuid(body: Body, field: string): string | null | undefined {
  const value = body[field];
  if (value === undefined) return undefined;
  if (value === null) return null;
  return parseUuid(value, field);
}

export function requiredUuidArray(body: Body, field: string): string[] {
  const value = body[field];
  if (!Array.isArray(value) || value.length === 0) {
    throw validationError(field, `${field} must contain at least one ID.`);
  }
  const ids = value.map((item) => parseUuid(item, field));
  if (new Set(ids).size !== ids.length) {
    throw validationError(field, `${field} must not contain duplicate IDs.`);
  }
  return ids;
}

export function optionalStringArray(body: Body, field: string, max: number): string[] | undefined {
  const value = body[field];
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw validationError(field, `${field} must be a list of strings.`);
  }
  return value.map((item) => checkLength(item.trim(), field, max)).filter((item) => item !== '');
}

export function optionalJsonObject(body: Body, field: string): Record<string, unknown> | undefined {
  const value = body[field];
  if (value === undefined) return undefined;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw validationError(field, `${field} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

export function requiredHttpsUrl(body: Body, field: string): string {
  const value = requiredString(body, field, 2048);
  return checkHttpsUrl(value, field);
}

export function optionalHttpsUrl(body: Body, field: string): string | null | undefined {
  const value = optionalString(body, field, 2048);
  if (value === undefined || value === null) return value;
  return checkHttpsUrl(value, field);
}

function checkHttpsUrl(value: string, field: string): string {
  try {
    if (new URL(value).protocol === 'https:') return value;
  } catch {
    // Fall through to the validation error below.
  }
  throw validationError(field, `${field} must be an https URL.`);
}

function checkLength(value: string, field: string, max: number): string {
  if (value.length > max)
    throw validationError(field, `${field} must be at most ${max} characters.`);
  return value;
}

function checkSlug(value: string, field: string): string {
  if (!SLUG_PATTERN.test(value)) {
    throw validationError(
      field,
      `${field} may only contain lowercase letters, numbers, and hyphens.`,
    );
  }
  return value;
}

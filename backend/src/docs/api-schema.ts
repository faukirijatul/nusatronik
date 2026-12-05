import { ApiBody } from '@nestjs/swagger';

type Schema = Record<string, unknown>;

export const str = (description: string, extra: Schema = {}): Schema => ({
  type: 'string',
  description,
  ...extra,
});

export const int = (description: string, extra: Schema = {}): Schema => ({
  type: 'integer',
  description,
  ...extra,
});

export const bool = (description: string): Schema => ({ type: 'boolean', description });

export const uuid = (description: string): Schema => ({
  type: 'string',
  format: 'uuid',
  description,
});

export const httpsUrl = (description: string, extra: Schema = {}): Schema => ({
  type: 'string',
  format: 'uri',
  description,
  ...extra,
});

export const choice = (description: string, values: readonly string[]): Schema => ({
  type: 'string',
  enum: [...values],
  description,
});

export const list = (description: string, items: Schema): Schema => ({
  type: 'array',
  description,
  items,
});

// Every successful response is wrapped in { data }.
export const dataEnvelope = (data: Schema): Schema => ({
  type: 'object',
  properties: { data },
});

export function jsonBody(properties: Record<string, Schema>, required: string[] = []) {
  return ApiBody({
    schema: {
      type: 'object',
      properties,
      ...(required.length > 0 ? { required } : {}),
    },
  });
}

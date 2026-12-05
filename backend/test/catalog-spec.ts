import { ExecutionContext, HttpException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { generateKeyPairSync } from 'node:crypto';
import { AdminCatalogService } from '../src/modules/catalog/admin-catalog.service';
import { requiredInt } from '../src/modules/catalog/catalog.validation';
import { PermissionGuard } from '../src/modules/identity/permission.guard';
import type { TokenService } from '../src/modules/identity/token.service';
import type { PrismaService } from '../src/prisma/prisma.service';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.JWT_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

const actor = { userId: 'user-1', ipAddress: '127.0.0.1' };

async function statusOf(promise: Promise<unknown>): Promise<number | undefined> {
  return promise.then(
    () => undefined,
    (error: HttpException) => error.getStatus(),
  );
}

describe('catalog validation', () => {
  it('rejects null for a required integer instead of passing it through', async () => {
    expect(() => requiredInt({ version: null }, 'version', 1, 10)).toThrow(HttpException);
    expect(() => requiredInt({}, 'version', 1, 10)).toThrow(HttpException);
    expect(requiredInt({ version: 3 }, 'version', 1, 10)).toBe(3);
  });
});

describe('AdminCatalogService optimistic locking', () => {
  const current = {
    version: 3,
    price: BigInt(100000),
    compareAtPrice: null,
    minOrderQty: 1,
    maxOrderQty: null,
    product: { deletedAt: null },
  };

  function serviceWith(tx: Record<string, unknown>) {
    const prisma = {
      $transaction: (fn: (client: unknown) => Promise<unknown>) => fn(tx),
    } as unknown as PrismaService;
    return new AdminCatalogService(prisma);
  }

  it('returns 409 when the expected version is stale', async () => {
    const service = serviceWith({
      variant: { findUnique: jest.fn().mockResolvedValue(current), updateMany: jest.fn() },
    });

    await expect(statusOf(service.updateVariant('v1', { version: 2 }, actor))).resolves.toBe(409);
  });

  it('returns 409 when the conditional update matches no row', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const service = serviceWith({
      variant: { findUnique: jest.fn().mockResolvedValue(current), updateMany },
      priceHistory: { create: jest.fn() },
    });

    await expect(statusOf(service.updateVariant('v1', { version: 3 }, actor))).resolves.toBe(409);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'v1', version: 3 } }),
    );
  });
});

describe('PermissionGuard', () => {
  function contextWith(headers: Record<string, string>) {
    const request = { headers };
    return {
      context: {
        getHandler: () => undefined,
        getClass: () => undefined,
        switchToHttp: () => ({ getRequest: () => request }),
      } as unknown as ExecutionContext,
      request,
    };
  }

  function guardWith(options: { granted: string[]; userStatus?: string }) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['product.write']),
    } as unknown as Reflector;
    const tokens = {
      verifyAccessToken: jest.fn().mockReturnValue({ sub: 'user-1' }),
    } as unknown as TokenService;
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          status: options.userStatus ?? 'ACTIVE',
          deletedAt: null,
        }),
      },
      permission: {
        findMany: jest.fn().mockResolvedValue(options.granted.map((code) => ({ code }))),
      },
    } as unknown as PrismaService;
    return new PermissionGuard(reflector, tokens, prisma);
  }

  it('returns 401 when no bearer token is sent', async () => {
    const { context } = contextWith({});
    await expect(
      statusOf(guardWith({ granted: ['product.write'] }).canActivate(context)),
    ).resolves.toBe(401);
  });

  it('returns 403 when the caller lacks the required permission', async () => {
    const { context } = contextWith({ authorization: 'Bearer token' });
    await expect(statusOf(guardWith({ granted: [] }).canActivate(context))).resolves.toBe(403);
  });

  it('allows an active user who holds the permission and attaches the user', async () => {
    const { context, request } = contextWith({ authorization: 'Bearer token' });
    await expect(guardWith({ granted: ['product.write'] }).canActivate(context)).resolves.toBe(
      true,
    );
    expect(request).toMatchObject({ user: { id: 'user-1' } });
  });
});

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import type { User } from '../../generated/prisma/client';
import { UserStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { forbidden, unauthorized } from './auth.errors';
import { TokenService } from './token.service';

export type AuthenticatedRequest = Request & { user: User };

const REQUIRED_PERMISSIONS = 'requiredPermissions';

// Every listed permission must be granted to the caller through one of their roles.
export function RequirePermissions(...permissions: string[]) {
  return applyDecorators(SetMetadata(REQUIRED_PERMISSIONS, permissions), ApiBearerAuth());
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = [
      ...new Set(
        this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS, [
          context.getHandler(),
          context.getClass(),
        ]) ?? [],
      ),
    ];

    const request = context.switchToHttp().getRequest<Request & { user?: User }>();
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const claims = token ? this.tokens.verifyAccessToken(token) : null;
    if (!claims) throw unauthorized();

    const user = await this.prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || user.deletedAt || user.status !== UserStatus.ACTIVE) throw forbidden();

    const granted = await this.prisma.permission.findMany({
      where: {
        code: { in: required },
        rolePermissions: { some: { role: { userRoles: { some: { userId: user.id } } } } },
      },
      select: { code: true },
    });
    if (granted.length !== required.length) {
      throw forbidden('Anda tidak punya izin untuk melakukan tindakan ini.');
    }

    (request as AuthenticatedRequest).user = user;
    return true;
  }
}

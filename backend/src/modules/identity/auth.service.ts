import { Inject, Injectable } from '@nestjs/common';
import { createHash, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { User } from '../../generated/prisma/client';
import { OtpChannel, OtpPurpose, UserStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import {
  deliveryFailed,
  forbidden,
  gone,
  rateLimited,
  unauthorized,
  validationError,
} from './auth.errors';
import { GoogleAuthService } from './google-auth.service';
import { OTP_SENDER, type OtpSender } from './otp-sender';
import { TokenService, ACCESS_TOKEN_TTL_SECONDS } from './token.service';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface DeviceInfo {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly google: GoogleAuthService,
    @Inject(OTP_SENDER) private readonly otpSender: OtpSender,
  ) {}

  async requestOtp(
    input: { email?: unknown; purpose?: unknown },
    now: Date = new Date(),
  ): Promise<{ otp_id: string; expires_in: number; resend_after: number }> {
    const email = normalizeEmail(input.email);
    if (input.purpose !== OtpPurpose.LOGIN) {
      throw validationError('purpose', 'The OTP purpose only supports LOGIN for now.');
    }

    const latest = await this.prisma.otpCode.findFirst({
      where: { target: email, purpose: OtpPurpose.LOGIN, channel: OtpChannel.EMAIL },
      orderBy: { createdAt: 'desc' },
    });
    if (latest) {
      const elapsed = now.getTime() - latest.createdAt.getTime();
      if (elapsed < OTP_RESEND_MS) {
        const retryAfter = Math.ceil((OTP_RESEND_MS - elapsed) / 1000);
        throw rateLimited('Please wait a moment before requesting a new OTP code.', retryAfter);
      }
    }

    const otpId = randomUUID();
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await this.prisma.otpCode.create({
      data: {
        id: otpId,
        target: email,
        channel: OtpChannel.EMAIL,
        purpose: OtpPurpose.LOGIN,
        codeHash: hashOtp(otpId, code),
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        createdAt: now,
      },
    });
    try {
      await this.otpSender.send({
        otpId,
        channel: OtpChannel.EMAIL,
        purpose: OtpPurpose.LOGIN,
        target: email,
        code,
      });
    } catch {
      // Remove the unsent code so the user can retry without waiting for the resend cooldown.
      await this.prisma.otpCode.delete({ where: { id: otpId } });
      throw deliveryFailed();
    }

    return {
      otp_id: otpId,
      expires_in: OTP_TTL_MS / 1000,
      resend_after: OTP_RESEND_MS / 1000,
    };
  }

  async verifyOtp(
    input: { otp_id?: unknown; code?: unknown },
    device: DeviceInfo = {},
    now: Date = new Date(),
  ): Promise<AuthResult> {
    const otpId = requireString(input.otp_id, 'otp_id');
    const code = requireString(input.code, 'code');

    const otp = await this.prisma.otpCode.findUnique({ where: { id: otpId } });
    if (!otp || otp.consumedAt)
      throw validationError('code', 'The OTP code is incorrect or has already been used.');
    if (otp.expiresAt.getTime() <= now.getTime()) {
      throw gone('The OTP code has expired. Please request a new code.');
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw rateLimited('Too many attempts. Please request a new OTP code.', 0);
    }

    if (!safeEqual(otp.codeHash, hashOtp(otpId, code))) {
      await this.prisma.otpCode.update({
        where: { id: otpId },
        data: { attempts: { increment: 1 } },
      });
      throw validationError('code', 'The OTP code is incorrect.');
    }

    // Guard against two concurrent requests using the same correct code.
    const consumed = await this.prisma.otpCode.updateMany({
      where: { id: otpId, consumedAt: null },
      data: { consumedAt: now },
    });
    if (consumed.count === 0)
      throw validationError('code', 'The OTP code is incorrect or has already been used.');

    const email = otp.target;
    const existing = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null },
    });
    const user = existing
      ? await this.prisma.user.update({
          where: { id: existing.id },
          data: { emailVerifiedAt: existing.emailVerifiedAt ?? now, lastLoginAt: now },
        })
      : await this.prisma.user.create({
          data: {
            email,
            fullName: 'User',
            emailVerifiedAt: now,
            lastLoginAt: now,
          },
        });
    assertActive(user);

    return this.issueSession(user, device, now);
  }

  async loginWithGoogle(
    input: { id_token?: unknown },
    device: DeviceInfo = {},
    now: Date = new Date(),
  ): Promise<AuthResult> {
    const idToken = requireString(input.id_token, 'id_token');
    const profile = await this.google.verifyIdToken(idToken, now);

    const existing = await this.prisma.user.findFirst({
      where: { email: { equals: profile.email, mode: 'insensitive' }, deletedAt: null },
    });
    const user = existing
      ? await this.prisma.user.update({
          where: { id: existing.id },
          data: { emailVerifiedAt: existing.emailVerifiedAt ?? now, lastLoginAt: now },
        })
      : await this.prisma.user.create({
          data: {
            email: profile.email,
            fullName: (profile.name ?? profile.email.split('@')[0]).slice(0, 120),
            avatarUrl: profile.picture,
            emailVerifiedAt: now,
            lastLoginAt: now,
          },
        });
    assertActive(user);

    return this.issueSession(user, device, now);
  }

  async refresh(
    refreshToken: string | undefined,
    device: DeviceInfo = {},
    now: Date = new Date(),
  ): Promise<AuthResult> {
    const session = await this.findSessionByToken(refreshToken);
    if (!session) throw unauthorized();

    // A rotated token presented again means it was stolen or replayed. Revoke the whole family.
    if (session.revokedAt) {
      await this.revokeFamily(session.familyId, now);
      throw unauthorized();
    }
    if (session.expiresAt.getTime() <= now.getTime()) throw unauthorized();

    const rotated = await this.prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: now },
    });
    if (rotated.count === 0) {
      await this.revokeFamily(session.familyId, now);
      throw unauthorized();
    }

    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.deletedAt) throw unauthorized();
    assertActive(user);

    return this.issueSession(user, device, now, session.familyId);
  }

  async logout(refreshToken: string | undefined, now: Date = new Date()): Promise<void> {
    const session = await this.findSessionByToken(refreshToken);
    if (!session || session.revokedAt) return;
    await this.prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  async logoutAll(accessToken: string | undefined, now: Date = new Date()): Promise<void> {
    const claims = accessToken ? this.tokens.verifyAccessToken(accessToken, now) : null;
    if (!claims) throw unauthorized();
    await this.prisma.session.updateMany({
      where: { userId: claims.sub, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  private async issueSession(
    user: User,
    device: DeviceInfo,
    now: Date,
    familyId: string = randomUUID(),
  ): Promise<AuthResult> {
    const refreshToken = this.tokens.generateRefreshToken();
    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.tokens.hashRefreshToken(refreshToken),
        familyId,
        expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
        userAgent: device.userAgent,
        ipAddress: device.ipAddress,
        createdAt: now,
      },
    });

    return {
      accessToken: this.tokens.signAccessToken(user.id, now),
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user,
    };
  }

  private findSessionByToken(refreshToken: string | undefined) {
    if (!refreshToken) return null;
    return this.prisma.session.findFirst({
      where: { refreshTokenHash: this.tokens.hashRefreshToken(refreshToken) },
    });
  }

  private async revokeFamily(familyId: string, now: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: now },
    });
  }
}

export function normalizeEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw validationError('email', 'Email address is invalid.');
  }
  return email;
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw validationError(field, `${field} is required.`);
  }
  return value.trim();
}

function assertActive(user: User): void {
  if (user.deletedAt || user.status !== UserStatus.ACTIVE) throw forbidden();
}

function hashOtp(otpId: string, code: string): string {
  return createHash('sha256').update(`${otpId}:${code}`).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

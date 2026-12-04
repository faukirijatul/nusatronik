import { createHash, generateKeyPairSync } from 'node:crypto';
import { AuthService, OTP_MAX_ATTEMPTS } from '../src/modules/identity/auth.service';
import { TokenService } from '../src/modules/identity/token.service';
import type { GoogleAuthService } from '../src/modules/identity/google-auth.service';
import type { OtpSender } from '../src/modules/identity/otp-sender';
import type { PrismaService } from '../src/prisma/prisma.service';
import { WhatsAppOtpSender } from '../src/modules/identity/whatsapp-otp-sender';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.JWT_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

const NOW = new Date('2026-01-01T00:00:00Z');

function hashOtp(otpId: string, code: string) {
  return createHash('sha256').update(`${otpId}:${code}`).digest('hex');
}

describe('WhatsAppOtpSender', () => {
  const config = { accessToken: 'token', phoneNumberId: '123', templateName: 'otp_login', templateLanguage: 'id' };
  const message = { otpId: 'otp-1', channel: 'WHATSAPP' as const, purpose: 'LOGIN' as const, target: '+628123456789', code: '042917' };

  it('sends the code as an authentication template to the recipient without "+"', async () => {
    const fetchFn = jest.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    await new WhatsAppOtpSender(config, fetchFn as unknown as typeof fetch).send(message);

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://graph.facebook.com/v22.0/123/messages');
    expect(init.headers.Authorization).toBe('Bearer token');
    expect(JSON.parse(init.body)).toMatchObject({
      to: '628123456789',
      type: 'template',
      template: {
        name: 'otp_login',
        language: { code: 'id' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: '042917' }] }],
      },
    });
  });

  it('throws when the Cloud API rejects the message so the failure is not silent', async () => {
    const fetchFn = jest.fn().mockResolvedValue(new Response('{"error":"bad"}', { status: 400 }));
    await expect(new WhatsAppOtpSender(config, fetchFn as unknown as typeof fetch).send(message)).rejects.toThrow(
      'HTTP 400',
    );
  });

  it('is only enabled when both WhatsApp credentials are set', () => {
    expect(WhatsAppOtpSender.fromEnv({})).toBeNull();
    expect(WhatsAppOtpSender.fromEnv({ WHATSAPP_ACCESS_TOKEN: 'x' })).toBeNull();
    expect(WhatsAppOtpSender.fromEnv({ WHATSAPP_ACCESS_TOKEN: 'x', WHATSAPP_PHONE_NUMBER_ID: '1' })).not.toBeNull();
  });
});

describe('TokenService', () => {
  const tokens = new TokenService();

  it('round-trips a signed access token', () => {
    const token = tokens.signAccessToken('user-1', NOW);
    expect(tokens.verifyAccessToken(token, NOW)?.sub).toBe('user-1');
  });

  it('rejects a tampered payload', () => {
    const [header, , signature] = tokens.signAccessToken('user-1', NOW).split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'admin', iat: 0, exp: 9999999999 })).toString('base64url');
    expect(tokens.verifyAccessToken(`${header}.${forged}.${signature}`, NOW)).toBeNull();
  });

  it('rejects an expired access token', () => {
    const token = tokens.signAccessToken('user-1', NOW);
    const later = new Date(NOW.getTime() + 16 * 60 * 1000);
    expect(tokens.verifyAccessToken(token, later)).toBeNull();
  });
});

describe('AuthService', () => {
  function build(prismaOverrides: Record<string, unknown>) {
    const prisma = {
      otpCode: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn(), findFirst: jest.fn(), create: jest.fn() },
      user: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn(), create: jest.fn() },
      session: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
      ...prismaOverrides,
    };
    const otpSender: OtpSender = { send: jest.fn() };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      new TokenService(),
      {} as GoogleAuthService,
      otpSender,
    );
    return { service, prisma };
  }

  it('rejects a wrong OTP code and counts the attempt', async () => {
    const { service, prisma } = build({});
    prisma.otpCode.findUnique.mockResolvedValue({
      id: 'otp-1',
      codeHash: hashOtp('otp-1', '123456'),
      consumedAt: null,
      attempts: 0,
      expiresAt: new Date(NOW.getTime() + 60_000),
      target: '+6281234567890',
    });

    await expect(service.verifyOtp({ otp_id: 'otp-1', code: '000000' }, {}, NOW)).rejects.toMatchObject({
      status: 400,
    });
    expect(prisma.otpCode.update).toHaveBeenCalledWith({
      where: { id: 'otp-1' },
      data: { attempts: { increment: 1 } },
    });
  });

  it('blocks OTP verification once the attempt cap is reached, even with the right code', async () => {
    const { service, prisma } = build({});
    prisma.otpCode.findUnique.mockResolvedValue({
      id: 'otp-1',
      codeHash: hashOtp('otp-1', '123456'),
      consumedAt: null,
      attempts: OTP_MAX_ATTEMPTS,
      expiresAt: new Date(NOW.getTime() + 60_000),
      target: '+6281234567890',
    });

    await expect(service.verifyOtp({ otp_id: 'otp-1', code: '123456' }, {}, NOW)).rejects.toMatchObject({
      status: 429,
    });
    expect(prisma.otpCode.updateMany).not.toHaveBeenCalled();
  });

  it('revokes the whole session family when a rotated refresh token is reused', async () => {
    const { service, prisma } = build({});
    prisma.session.findFirst.mockResolvedValue({
      id: 's-1',
      userId: 'user-1',
      familyId: 'family-1',
      expiresAt: new Date(NOW.getTime() + 60_000),
      revokedAt: new Date(NOW.getTime() - 1000),
    });

    await expect(service.refresh('stolen-token', {}, NOW)).rejects.toMatchObject({ status: 401 });
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { familyId: 'family-1', revokedAt: null },
      data: { revokedAt: NOW },
    });
  });
});

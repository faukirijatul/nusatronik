import { Injectable } from '@nestjs/common';
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  createSign,
  createVerify,
  randomBytes,
} from 'node:crypto';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

export interface AccessTokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

// RS256 access tokens. The private key comes from JWT_PRIVATE_KEY (PEM, "\n" escaped allowed).
@Injectable()
export class TokenService {
  signAccessToken(userId: string, now: Date = new Date()): string {
    const iat = Math.floor(now.getTime() / 1000);
    const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = base64url(
      JSON.stringify({ sub: userId, iat, exp: iat + ACCESS_TOKEN_TTL_SECONDS }),
    );
    const data = `${header}.${payload}`;
    const signature = createSign('RSA-SHA256').update(data).sign(this.privateKey(), 'base64url');
    return `${data}.${signature}`;
  }

  verifyAccessToken(token: string, now: Date = new Date()): AccessTokenPayload | null {
    const [header, payload, signature] = token.split('.');
    if (!header || !payload || !signature) return null;

    const headerJson = parseJson(Buffer.from(header, 'base64url').toString());
    if (headerJson?.alg !== 'RS256') return null;

    const valid = createVerify('RSA-SHA256')
      .update(`${header}.${payload}`)
      .verify(createPublicKey(this.privateKey()), signature, 'base64url');
    if (!valid) return null;

    const claims = parseJson(
      Buffer.from(payload, 'base64url').toString(),
    ) as AccessTokenPayload | null;
    if (!claims || typeof claims.sub !== 'string' || typeof claims.exp !== 'number') return null;
    if (claims.exp * 1000 <= now.getTime()) return null;
    return claims;
  }

  generateRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private privateKey() {
    const pem = process.env.JWT_PRIVATE_KEY;
    if (!pem) throw new Error('JWT_PRIVATE_KEY is not set');
    return createPrivateKey(pem.replace(/\\n/g, '\n'));
  }
}

function base64url(value: string): string {
  return Buffer.from(value).toString('base64url');
}

function parseJson(value: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

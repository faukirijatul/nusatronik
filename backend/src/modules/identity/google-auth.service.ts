import { Injectable } from '@nestjs/common';
import { unauthorized } from './auth.errors';

export interface GoogleProfile {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

// Verifies the ID token with Google's tokeninfo endpoint, which checks the signature server-side.
@Injectable()
export class GoogleAuthService {
  async verifyIdToken(idToken: string, now: Date = new Date()): Promise<GoogleProfile> {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) throw new Error('GOOGLE_CLIENT_ID is not set');

    const response = await fetch(`${TOKENINFO_URL}?id_token=${encodeURIComponent(idToken)}`);
    if (!response.ok) throw unauthorized('Token Google tidak valid.');

    const info = (await response.json()) as Record<string, unknown>;
    const expiresAt = Number(info.exp) * 1000;
    const emailVerified = info.email_verified === true || info.email_verified === 'true';

    if (
      info.aud !== clientId ||
      !GOOGLE_ISSUERS.includes(String(info.iss)) ||
      !emailVerified ||
      typeof info.sub !== 'string' ||
      typeof info.email !== 'string' ||
      !(expiresAt > now.getTime())
    ) {
      throw unauthorized('Token Google tidak valid.');
    }

    return {
      sub: info.sub,
      email: info.email,
      name: typeof info.name === 'string' ? info.name : undefined,
      picture: typeof info.picture === 'string' ? info.picture : undefined,
    };
  }
}

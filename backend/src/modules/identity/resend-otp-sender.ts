import { Logger } from '@nestjs/common';
import type { OtpMessage, OtpSender } from './otp-sender';

const RESEND_API_URL = 'https://api.resend.com/emails';
const REQUEST_TIMEOUT_MS = 10_000;

export interface ResendOtpConfig {
  apiKey: string;
  senderEmail: string;
  senderName: string;
}

// Sends OTP codes by email through the Resend HTTP API. The sender domain must be verified in Resend.
export class ResendOtpSender implements OtpSender {
  private readonly logger = new Logger(ResendOtpSender.name);

  constructor(
    private readonly config: ResendOtpConfig,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): ResendOtpSender | null {
    const { RESEND_API_KEY, OTP_SENDER_EMAIL } = env;
    if (!RESEND_API_KEY || !OTP_SENDER_EMAIL) return null;
    return new ResendOtpSender({
      apiKey: RESEND_API_KEY,
      senderEmail: OTP_SENDER_EMAIL,
      senderName: env.OTP_SENDER_NAME ?? 'Nusatronik',
    });
  }

  async send({ otpId, target, code }: OtpMessage): Promise<void> {
    const response = await this.fetchFn(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${this.config.senderName} <${this.config.senderEmail}>`,
        to: [target],
        subject: `Nusatronik verification code: ${code}`,
        text: `Your Nusatronik verification code is ${code}. The code is valid for 5 minutes. Do not share this code with anyone.`,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Resend responded ${response.status}: ${detail}`);
    }
    this.logger.log(`OTP ${otpId} sent via email to ${maskEmail(target)}`);
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

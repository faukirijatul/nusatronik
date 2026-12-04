import { Logger } from '@nestjs/common';
import type { OtpMessage, OtpSender } from './otp-sender';

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

export interface EmailOtpConfig {
  apiKey: string;
  senderEmail: string;
  senderName: string;
}

// Sends OTP codes by email through the Brevo transactional API (free plan).
export class BrevoOtpSender implements OtpSender {
  private readonly logger = new Logger(BrevoOtpSender.name);

  constructor(
    private readonly config: EmailOtpConfig,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): BrevoOtpSender | null {
    const apiKey = env.BREVO_API_KEY;
    const senderEmail = env.OTP_SENDER_EMAIL;
    if (!apiKey || !senderEmail) return null;
    return new BrevoOtpSender({
      apiKey,
      senderEmail,
      senderName: env.OTP_SENDER_NAME ?? 'Nusatronik',
    });
  }

  async send({ otpId, target, code }: OtpMessage): Promise<void> {
    const response = await this.fetchFn(BREVO_SEND_URL, {
      method: 'POST',
      headers: {
        'api-key': this.config.apiKey,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { email: this.config.senderEmail, name: this.config.senderName },
        to: [{ email: target }],
        subject: `Kode verifikasi Nusatronik: ${code}`,
        textContent: `Kode verifikasi Nusatronik Anda adalah ${code}. Kode berlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Email OTP ${otpId} failed with HTTP ${response.status}: ${detail}`);
    }
    this.logger.log(`OTP ${otpId} sent via email to ${maskEmail(target)}`);
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

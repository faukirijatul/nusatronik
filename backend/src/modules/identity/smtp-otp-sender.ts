import { Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import type { OtpMessage, OtpSender } from './otp-sender';

export interface SmtpOtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  senderEmail: string;
  senderName: string;
}

// Sends OTP codes by email through any SMTP server (Gmail, Brevo SMTP relay, and others).
export class SmtpOtpSender implements OtpSender {
  private readonly logger = new Logger(SmtpOtpSender.name);
  private readonly transporter: Pick<Transporter, 'sendMail'>;

  constructor(
    private readonly config: SmtpOtpConfig,
    transporter?: Pick<Transporter, 'sendMail'>,
  ) {
    this.transporter =
      transporter ??
      nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.port === 465,
        auth: { user: config.user, pass: config.pass },
      });
  }

  static fromEnv(env: NodeJS.ProcessEnv = process.env): SmtpOtpSender | null {
    const { SMTP_HOST, SMTP_USER, SMTP_PASS, OTP_SENDER_EMAIL } = env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !OTP_SENDER_EMAIL) return null;
    return new SmtpOtpSender({
      host: SMTP_HOST,
      port: Number(env.SMTP_PORT ?? 587),
      user: SMTP_USER,
      pass: SMTP_PASS,
      senderEmail: OTP_SENDER_EMAIL,
      senderName: env.OTP_SENDER_NAME ?? 'Nusatronik',
    });
  }

  async send({ otpId, target, code }: OtpMessage): Promise<void> {
    await this.transporter.sendMail({
      from: `${this.config.senderName} <${this.config.senderEmail}>`,
      to: target,
      subject: `Kode verifikasi Nusatronik: ${code}`,
      text: `Kode verifikasi Nusatronik Anda adalah ${code}. Kode berlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`,
    });
    this.logger.log(`OTP ${otpId} sent via email to ${maskEmail(target)}`);
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

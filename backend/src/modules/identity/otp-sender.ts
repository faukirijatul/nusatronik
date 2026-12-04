import { Injectable, Logger } from '@nestjs/common';
import type { OtpChannel, OtpPurpose } from '../../generated/prisma/enums';

export const OTP_SENDER = Symbol('OTP_SENDER');

export interface OtpMessage {
  otpId: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  target: string;
  code: string;
}

// Delivers OTP codes to the user. Replace with the WhatsApp/SMS provider adapter once a provider is contracted.
export interface OtpSender {
  send(message: OtpMessage): Promise<void>;
}

// Adapter for dev and staging. The code is written to logs only when OTP_LOG_CODE=true.
@Injectable()
export class LogOtpSender implements OtpSender {
  private readonly logger = new Logger(LogOtpSender.name);

  async send({ otpId, channel, target, code }: OtpMessage): Promise<void> {
    const masked = `***${target.slice(-4)}`;
    const suffix = process.env.OTP_LOG_CODE === 'true' ? ` code=${code}` : '';
    this.logger.log(`OTP ${otpId} sent via ${channel} to ${masked}${suffix}`);
  }
}

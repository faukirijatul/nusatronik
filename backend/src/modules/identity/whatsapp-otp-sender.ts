import { Logger } from '@nestjs/common';
import type { OtpMessage, OtpSender } from './otp-sender';

const GRAPH_API_VERSION = 'v22.0';

export interface WhatsAppOtpConfig {
  accessToken: string;
  phoneNumberId: string;
  templateName: string;
  templateLanguage: string;
}

// Sends OTP codes through the WhatsApp Cloud API as an Authentication template message.
export class WhatsAppOtpSender implements OtpSender {
  private readonly logger = new Logger(WhatsAppOtpSender.name);

  constructor(
    private readonly config: WhatsAppOtpConfig,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): WhatsAppOtpSender | null {
    const accessToken = env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID;
    if (!accessToken || !phoneNumberId) return null;
    return new WhatsAppOtpSender({
      accessToken,
      phoneNumberId,
      templateName: env.WHATSAPP_OTP_TEMPLATE ?? 'otp_login',
      templateLanguage: env.WHATSAPP_OTP_TEMPLATE_LANGUAGE ?? 'id',
    });
  }

  async send({ otpId, target, code }: OtpMessage): Promise<void> {
    const { accessToken, phoneNumberId, templateName, templateLanguage } = this.config;
    const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`;

    const response = await this.fetchFn(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        // The Cloud API expects the recipient without the leading "+".
        to: target.replace(/^\+/, ''),
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLanguage },
          components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`WhatsApp OTP ${otpId} failed with HTTP ${response.status}: ${detail}`);
    }
    this.logger.log(`OTP ${otpId} sent via WhatsApp to ***${target.slice(-4)}`);
  }
}

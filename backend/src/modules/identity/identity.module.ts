import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { SmtpOtpSender } from './smtp-otp-sender';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleAuthService } from './google-auth.service';
import { LogOtpSender, OTP_SENDER } from './otp-sender';
import { TokenService } from './token.service';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    GoogleAuthService,
    // Without SMTP credentials, OTP codes are only logged (local development).
    { provide: OTP_SENDER, useFactory: () => SmtpOtpSender.fromEnv() ?? new LogOtpSender() },
  ],
})
export class IdentityModule {}

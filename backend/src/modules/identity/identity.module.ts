import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleAuthService } from './google-auth.service';
import { LogOtpSender, OTP_SENDER } from './otp-sender';
import { ResendOtpSender } from './resend-otp-sender';
import { TokenService } from './token.service';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    GoogleAuthService,
    // Without a Resend API key, OTP codes are only logged (local development).
    { provide: OTP_SENDER, useFactory: () => ResendOtpSender.fromEnv() ?? new LogOtpSender() },
  ],
  exports: [TokenService],
})
export class IdentityModule {}

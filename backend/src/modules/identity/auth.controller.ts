import { Body, Controller, Headers, HttpCode, Ip, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { User } from '../../generated/prisma/client';
import { REFRESH_TTL_MS, AuthResult, AuthService } from './auth.service';

const REFRESH_COOKIE = 'refresh_token';
const REFRESH_COOKIE_PATH = '/auth';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('otp/request')
  @HttpCode(202)
  async requestOtp(@Body() body: Record<string, unknown> | undefined) {
    return { data: await this.auth.requestOtp(body ?? {}) };
  }

  @Post('otp/verify')
  async verifyOtp(
    @Body() body: Record<string, unknown> | undefined,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.verifyOtp(body ?? {}, { userAgent, ipAddress });
    return this.sendSession(res, result);
  }

  @Post('google')
  async google(
    @Body() body: Record<string, unknown> | undefined,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.loginWithGoogle(body ?? {}, { userAgent, ipAddress });
    return this.sendSession(res, result);
  }

  @Post('refresh')
  async refresh(
    @Headers('cookie') cookieHeader: string | undefined,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.refresh(readCookie(cookieHeader, REFRESH_COOKIE), {
      userAgent,
      ipAddress,
    });
    return this.sendSession(res, result);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Headers('cookie') cookieHeader: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(readCookie(cookieHeader, REFRESH_COOKIE));
    res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
  }

  @Post('logout-all')
  @HttpCode(204)
  async logoutAll(
    @Headers('authorization') authorization: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const accessToken = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    await this.auth.logoutAll(accessToken);
    res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
  }

  private sendSession(res: Response, result: AuthResult) {
    res.cookie(REFRESH_COOKIE, result.refreshToken, {
      ...refreshCookieOptions(),
      maxAge: REFRESH_TTL_MS,
    });
    const data: Record<string, unknown> = {
      access_token: result.accessToken,
      expires_in: result.expiresIn,
    };
    if (result.user) data.user = toUserDto(result.user);
    return { data };
  }
}

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'strict' as const,
    path: REFRESH_COOKIE_PATH,
  };
}

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return undefined;
}

function toUserDto(user: User) {
  return {
    id: user.id,
    full_name: user.fullName,
    email: user.email,
    phone: user.phone,
    avatar_url: user.avatarUrl,
  };
}

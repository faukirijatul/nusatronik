import { Body, Controller, Headers, HttpCode, Ip, Post, Res } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { User } from '../../generated/prisma/client';
import { choice, dataEnvelope, httpsUrl, int, jsonBody, str, uuid } from '../../docs/api-schema';
import { REFRESH_TTL_MS, AuthResult, AuthService } from './auth.service';

const REFRESH_COOKIE = 'refresh_token';
const REFRESH_COOKIE_PATH = '/auth';

const sessionData = dataEnvelope({
  type: 'object',
  properties: {
    access_token: str('JWT access token. Send it as `Authorization: Bearer <token>`.'),
    expires_in: int('Access token lifetime in seconds.', { example: 900 }),
    user: {
      type: 'object',
      properties: {
        id: uuid('User ID.'),
        full_name: str('Full name.'),
        email: str('Email address.', { format: 'email' }),
        phone: str('Phone number in E.164 format.', { nullable: true }),
        avatar_url: httpsUrl('Avatar image URL.', { nullable: true }),
      },
    },
  },
});

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('otp/request')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Request a login OTP by email',
    description:
      'Sends a 6-digit code to the email address. The code expires after 5 minutes. ' +
      'A new code can be requested 60 seconds after the previous one.',
  })
  @jsonBody(
    {
      email: str('Email address that receives the code.', { format: 'email' }),
      purpose: choice('Purpose of the code. Only LOGIN is supported.', ['LOGIN']),
    },
    ['email', 'purpose'],
  )
  @ApiAcceptedResponse({
    description: 'Code sent. Use otp_id to verify it.',
    schema: dataEnvelope({
      type: 'object',
      properties: {
        otp_id: uuid('ID of the OTP request. Send it to POST /auth/otp/verify.'),
        expires_in: int('Code lifetime in seconds.', { example: 300 }),
        resend_after: int('Seconds to wait before requesting another code.', { example: 60 }),
      },
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid email address or purpose.' })
  @ApiResponse({ status: 429, description: 'Wait before requesting another code.' })
  @ApiResponse({ status: 502, description: 'The code could not be delivered.' })
  async requestOtp(@Body() body: Record<string, unknown> | undefined) {
    return { data: await this.auth.requestOtp(body ?? {}) };
  }

  @Post('otp/verify')
  @ApiOperation({
    summary: 'Verify the OTP and sign in',
    description:
      'Returns an access token in the body and sets the refresh_token httpOnly cookie. ' +
      'The user account is created on first sign-in.',
  })
  @jsonBody(
    {
      otp_id: uuid('ID returned by POST /auth/otp/request.'),
      code: str('6-digit code from the email.'),
    },
    ['otp_id', 'code'],
  )
  @ApiCreatedResponse({ description: 'Signed in.', schema: sessionData })
  @ApiBadRequestResponse({ description: 'Wrong code, or the code was already used.' })
  @ApiResponse({ status: 410, description: 'The code expired. Request a new one.' })
  @ApiResponse({ status: 429, description: 'Too many failed attempts. Request a new code.' })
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
  @ApiOperation({
    summary: 'Sign in with a Google ID token',
    description:
      'Verifies the Google ID token, then signs in the user. The account is created on first sign-in. ' +
      'Returns an access token and sets the refresh_token cookie.',
  })
  @jsonBody({ id_token: str('Google ID token from the Google Sign-In button.') }, ['id_token'])
  @ApiCreatedResponse({ description: 'Signed in.', schema: sessionData })
  @ApiBadRequestResponse({ description: 'id_token is missing.' })
  @ApiUnauthorizedResponse({ description: 'The Google ID token is invalid or expired.' })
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
  @ApiCookieAuth('refresh_token')
  @ApiOperation({
    summary: 'Get a new access token',
    description:
      'Reads the refresh_token cookie, rotates it, and returns a new access token. ' +
      'Reusing a rotated refresh token revokes the whole session family.',
  })
  @ApiCreatedResponse({ description: 'New session issued.', schema: sessionData })
  @ApiUnauthorizedResponse({ description: 'The refresh token is missing, invalid, or expired.' })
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
  @ApiCookieAuth('refresh_token')
  @ApiOperation({
    summary: 'Sign out of the current session',
    description: 'Revokes the session in the refresh_token cookie and clears the cookie.',
  })
  @ApiNoContentResponse({ description: 'Signed out.' })
  async logout(
    @Headers('cookie') cookieHeader: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(readCookie(cookieHeader, REFRESH_COOKIE));
    res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
  }

  @Post('logout-all')
  @HttpCode(204)
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'Sign out of all sessions',
    description:
      'Revokes every session of the signed-in user, on every device. Requires a valid access token.',
  })
  @ApiNoContentResponse({ description: 'All sessions revoked.' })
  @ApiUnauthorizedResponse({ description: 'The access token is missing, invalid, or expired.' })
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

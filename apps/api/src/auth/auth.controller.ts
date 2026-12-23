import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { LoginDto, SessionDto } from './auth.dto.js';
import { AuthService, TooManyAttemptsException } from './auth.service.js';
import { Public } from './public.decorator.js';
import { CurrentSession, type Session } from './session.js';
import { SESSION_COOKIE, clearCookieOptions, sessionCookieOptions } from './session-cookie.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Session cookie set.' })
  @ApiUnauthorizedResponse({ description: 'Wrong identifier or password.' })
  @ApiResponse({ status: 429, description: 'Too many failed attempts; see Retry-After.' })
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    try {
      const token = await this.auth.login(body.username, body.password);
      response.cookie(SESSION_COOKIE, token, sessionCookieOptions);
    } catch (error) {
      if (error instanceof TooManyAttemptsException) {
        response.setHeader('Retry-After', String(error.retryAfterSeconds));
      }
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(SESSION_COOKIE, clearCookieOptions);
  }

  @Get('session')
  @ApiOkResponse({ type: SessionDto })
  @ApiUnauthorizedResponse()
  session(@CurrentSession() session: Session): SessionDto {
    return { householdId: session.householdId };
  }
}

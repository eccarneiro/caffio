import {
  type ChangePasswordRequest,
  changePasswordRequestSchema,
  type CsrfResponse,
  type EmailOnlyRequest,
  emailOnlyRequestSchema,
  type LoginRequest,
  loginRequestSchema,
  type MessageResponse,
  type ResetPasswordRequest,
  resetPasswordRequestSchema,
  type SessionResponse,
  type SignupRequest,
  signupRequestSchema,
  type TokenRequest,
  tokenRequestSchema,
} from '@caffio/shared';
import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../common/rate-limit/rate-limit.guard.js';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AuthService, type LoginResult } from './auth.service.js';
import { type AuthContext, mfaStatus, toSessionResponse } from './auth.types.js';
import {
  clearSessionCookie,
  type CookieConfig,
  cookieConfig,
  readCookie,
  setSessionCookie,
} from './cookies.js';
import { randomToken } from './crypto.js';
import { AllowPendingMfa, Auth, Public } from './decorators.js';

const MINUTE = 60;
const CHECK_INBOX =
  'Se o endereço estiver certo, o e-mail chega em instantes. Confira a caixa de entrada.';

@Controller('auth')
export class AuthController {
  private readonly cookies: CookieConfig;

  constructor(
    private readonly auth: AuthService,
    @Inject(ENV) env: Env,
  ) {
    this.cookies = cookieConfig(env);
  }

  private started(res: Response, result: LoginResult): SessionResponse {
    setSessionCookie(res, this.cookies, result.sessionId);
    return toSessionResponse(result.user, mfaStatus(result.user, { mfa: false }));
  }

  /** Entrega o token CSRF. O front chama uma vez ao carregar e repete o valor no cabeçalho. */
  @Public()
  @Get('csrf')
  csrf(@Req() req: Request, @Res({ passthrough: true }) res: Response): CsrfResponse {
    const csrfToken = readCookie(req, this.cookies.csrf.name) ?? randomToken();
    res.cookie(this.cookies.csrf.name, csrfToken, this.cookies.csrf.options);
    return { csrfToken };
  }

  @Public()
  @RateLimit({ name: 'signup', limit: 10, windowSeconds: 60 * MINUTE })
  @Post('signup')
  @HttpCode(202)
  async signup(
    @Body(new ZodValidationPipe(signupRequestSchema)) body: SignupRequest,
  ): Promise<MessageResponse> {
    await this.auth.signup(body.email, body.password, body.taste);
    return { message: CHECK_INBOX };
  }

  @Public()
  @RateLimit({ name: 'token', limit: 20, windowSeconds: 5 * MINUTE })
  @Post('verify-email')
  @HttpCode(200)
  async verifyEmail(
    @Body(new ZodValidationPipe(tokenRequestSchema)) body: TokenRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.started(res, await this.auth.verifyEmail(body.token));
  }

  @Public()
  @RateLimit({ name: 'login', limit: 20, windowSeconds: 5 * MINUTE })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginRequestSchema)) body: LoginRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.started(res, await this.auth.login(body.email, body.password));
  }

  @Public()
  @RateLimit({ name: 'magic-link', limit: 10, windowSeconds: 15 * MINUTE })
  @Post('magic-link')
  @HttpCode(202)
  async requestMagicLink(
    @Body(new ZodValidationPipe(emailOnlyRequestSchema)) body: EmailOnlyRequest,
  ): Promise<MessageResponse> {
    await this.auth.requestMagicLink(body.email);
    return { message: CHECK_INBOX };
  }

  @Public()
  @RateLimit({ name: 'token', limit: 20, windowSeconds: 5 * MINUTE })
  @Post('magic-link/consume')
  @HttpCode(200)
  async consumeMagicLink(
    @Body(new ZodValidationPipe(tokenRequestSchema)) body: TokenRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.started(res, await this.auth.consumeMagicLink(body.token));
  }

  @Public()
  @RateLimit({ name: 'password-forgot', limit: 10, windowSeconds: 15 * MINUTE })
  @Post('password/forgot')
  @HttpCode(202)
  async forgotPassword(
    @Body(new ZodValidationPipe(emailOnlyRequestSchema)) body: EmailOnlyRequest,
  ): Promise<MessageResponse> {
    await this.auth.requestPasswordReset(body.email);
    return { message: CHECK_INBOX };
  }

  @Public()
  @RateLimit({ name: 'token', limit: 20, windowSeconds: 5 * MINUTE })
  @Post('password/reset')
  @HttpCode(204)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordRequestSchema)) body: ResetPasswordRequest,
  ): Promise<void> {
    await this.auth.resetPassword(body.token, body.password);
  }

  @Post('password/change')
  @HttpCode(204)
  async changePassword(
    @Auth() auth: AuthContext,
    @Body(new ZodValidationPipe(changePasswordRequestSchema)) body: ChangePasswordRequest,
  ): Promise<void> {
    await this.auth.changePassword(
      auth.user,
      auth.sessionId,
      body.currentPassword,
      body.newPassword,
    );
  }

  @AllowPendingMfa()
  @Get('me')
  me(@Auth() auth: AuthContext): SessionResponse {
    return toSessionResponse(auth.user, auth.mfa);
  }

  @AllowPendingMfa()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Auth() auth: AuthContext,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(auth.sessionId);
    clearSessionCookie(res, this.cookies);
  }

  /** Encerra todas as sessões, inclusive a atual. */
  @Post('logout-all')
  @HttpCode(204)
  async logoutAll(
    @Auth() auth: AuthContext,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logoutEverywhere(auth.user.id);
    clearSessionCookie(res, this.cookies);
  }
}

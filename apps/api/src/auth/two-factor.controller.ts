import {
  type RecoveryCodesResponse,
  type SessionResponse,
  type TotpCodeRequest,
  totpCodeRequestSchema,
  type TwoFactorDisableRequest,
  twoFactorDisableRequestSchema,
  type TwoFactorSetupResponse,
  type TwoFactorVerifyRequest,
  twoFactorVerifyRequestSchema,
} from '@caffio/shared';
import { Body, Controller, HttpCode, Inject, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { type AuthContext, toSessionResponse } from './auth.types.js';
import { type CookieConfig, cookieConfig, setSessionCookie } from './cookies.js';
import { AllowPendingMfa, Auth } from './decorators.js';
import { SessionService } from './session.service.js';
import { TwoFactorService } from './two-factor.service.js';

@Controller('auth/2fa')
export class TwoFactorController {
  private readonly cookies: CookieConfig;

  constructor(
    private readonly twoFactor: TwoFactorService,
    private readonly sessions: SessionService,
    @Inject(ENV) env: Env,
  ) {
    this.cookies = cookieConfig(env);
  }

  /** Marca o segundo fator como concluído, trocando o ID da sessão. */
  private async elevate(auth: AuthContext, res: Response): Promise<void> {
    const sessionId = await this.sessions.rotate(auth.sessionId, auth.user.id, { mfa: true });
    setSessionCookie(res, this.cookies, sessionId);
  }

  @AllowPendingMfa()
  @Post('setup')
  @HttpCode(200)
  setup(@Auth() auth: AuthContext): Promise<TwoFactorSetupResponse> {
    return this.twoFactor.beginSetup(auth.user);
  }

  @AllowPendingMfa()
  @Post('enable')
  @HttpCode(200)
  async enable(
    @Auth() auth: AuthContext,
    @Body(new ZodValidationPipe(totpCodeRequestSchema)) body: TotpCodeRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RecoveryCodesResponse> {
    const recoveryCodes = await this.twoFactor.enable(auth.user, body.code);
    await this.elevate(auth, res);
    return { recoveryCodes };
  }

  @AllowPendingMfa()
  @Post('verify')
  @HttpCode(200)
  async verify(
    @Auth() auth: AuthContext,
    @Body(new ZodValidationPipe(twoFactorVerifyRequestSchema)) body: TwoFactorVerifyRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    await this.twoFactor.verify(auth.user, body);
    await this.elevate(auth, res);
    return toSessionResponse(auth.user, 'OK');
  }

  @Post('disable')
  @HttpCode(204)
  async disable(
    @Auth() auth: AuthContext,
    @Body(new ZodValidationPipe(twoFactorDisableRequestSchema)) body: TwoFactorDisableRequest,
  ): Promise<void> {
    await this.twoFactor.disable(auth.user, body.password, body.code);
  }
}

import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { RateLimitGuard } from '../common/rate-limit/rate-limit.guard.js';
import { EmailModule } from '../email/email.module.js';
import { TasteModule } from '../taste/taste.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CsrfGuard } from './csrf.guard.js';
import { PasswordService } from './password.service.js';
import { SessionGuard } from './session.guard.js';
import { SessionService } from './session.service.js';
import { TokenService } from './token.service.js';
import { TwoFactorController } from './two-factor.controller.js';
import { TwoFactorService } from './two-factor.service.js';

/**
 * Autenticação e os três guards globais, nesta ordem: CSRF, limite por IP e sessão.
 * Como são globais, toda rota nova já nasce protegida; as exceções usam decorators.
 */
@Module({
  imports: [EmailModule, TasteModule],
  controllers: [AuthController, TwoFactorController],
  providers: [
    AuthService,
    PasswordService,
    SessionService,
    TokenService,
    TwoFactorService,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [SessionService, PasswordService],
})
export class AuthModule {}

import type { Role } from '@caffio/shared';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Errors } from '../common/errors/errors.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../infra/prisma/prisma.service.js';
import { mfaStatus } from './auth.types.js';
import { type CookieConfig, cookieConfig, readCookie } from './cookies.js';
import { ALLOW_PENDING_MFA, IS_PUBLIC, ROLES } from './decorators.js';
import { SessionService } from './session.service.js';

/**
 * Guard global de autenticação e autorização. Nega por padrão:
 * - sem `@Public()`, a rota exige sessão válida;
 * - com o segundo fator pendente, só passam rotas `@AllowPendingMfa()`;
 * - com `@Roles(...)`, o papel do usuário precisa estar na lista.
 * O usuário é relido do banco a cada requisição, então mudança de papel vale na hora.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  private readonly cookies: CookieConfig;

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    @Inject(ENV) env: Env,
  ) {
    this.cookies = cookieConfig(env);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, targets)) return true;

    const req = context.switchToHttp().getRequest<Request>();
    const sessionId = readCookie(req, this.cookies.session.name);
    if (!sessionId) throw Errors.unauthenticated();
    const session = await this.sessions.get(sessionId);
    if (!session) throw Errors.unauthenticated();

    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) {
      await this.sessions.destroy(sessionId);
      throw Errors.unauthenticated();
    }

    const mfa = mfaStatus(user, session);
    const allowPending = this.reflector.getAllAndOverride<boolean | undefined>(
      ALLOW_PENDING_MFA,
      targets,
    );
    if (mfa !== 'OK' && !allowPending) throw Errors.mfaRequired();

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
    if (roles && !roles.includes(user.role)) throw Errors.forbidden();

    req.auth = { user, sessionId, mfa };
    return true;
  }
}

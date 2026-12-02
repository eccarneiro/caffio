import type { Role } from '@caffio/shared';
import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import { Errors } from '../common/errors/errors.js';
import type { AuthContext } from './auth.types.js';

export const IS_PUBLIC = 'auth:public';
export const ALLOW_PENDING_MFA = 'auth:allow-pending-mfa';
export const ROLES = 'auth:roles';
export const SKIP_CSRF = 'auth:skip-csrf';

/** Toda rota exige sessão por padrão. Marque com `@Public()` as que não exigem. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Rota acessível com o segundo fator ainda pendente (as do próprio 2FA, `me` e `logout`). */
export const AllowPendingMfa = () => SetMetadata(ALLOW_PENDING_MFA, true);

/** Restringe a rota aos papéis listados. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/**
 * Dispensa o CSRF. Só para rotas chamadas por servidores, como webhooks, que se autenticam
 * por assinatura e não por cookie.
 */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF, true);

/** Injeta o contexto de autenticação montado pelo `SessionGuard`. */
export const Auth = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext => {
    const { auth } = context.switchToHttp().getRequest<Request>();
    if (!auth) throw Errors.unauthenticated();
    return auth;
  },
);

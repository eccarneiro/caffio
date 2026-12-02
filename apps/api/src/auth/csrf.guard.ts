import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { CSRF_HEADER } from '@caffio/shared';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Errors } from '../common/errors/errors.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { type CookieConfig, cookieConfig, readCookie } from './cookies.js';
import { safeEqual } from './crypto.js';
import { SKIP_CSRF } from './decorators.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Proteção contra CSRF em três camadas, para toda requisição que altera estado:
 * 1. o cookie de sessão é SameSite=Lax, então o navegador não o envia em POST de outro site;
 * 2. se o navegador mandar `Origin`, ele precisa ser a origem do nosso front;
 * 3. double-submit: o cabeçalho `x-csrf-token` precisa repetir o valor do cookie de CSRF,
 *    que outro site não consegue ler.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly cookies: CookieConfig;

  constructor(
    private readonly reflector: Reflector,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.cookies = cookieConfig(env);
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method)) return true;
    if (
      this.reflector.getAllAndOverride<boolean | undefined>(SKIP_CSRF, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }

    const origin = req.get('origin');
    if (origin !== undefined && origin !== this.env.WEB_ORIGIN) throw Errors.csrf();

    const cookie = readCookie(req, this.cookies.csrf.name);
    const header = req.get(CSRF_HEADER);
    if (!cookie || !header || !safeEqual(cookie, header)) throw Errors.csrf();
    return true;
  }
}

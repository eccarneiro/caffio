import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { SESSION_ABSOLUTE_SECONDS } from './session.service.js';

/**
 * Em HTTPS os cookies usam o prefixo `__Host-`: o navegador só os aceita com Secure, Path=/
 * e sem Domain, o que impede um subdomínio de plantar ou sobrescrever o cookie.
 * Em desenvolvimento (HTTP) o prefixo não pode ser usado.
 */
export function cookieConfig(env: Pick<Env, 'WEB_ORIGIN'>) {
  const secure = env.WEB_ORIGIN.startsWith('https://');
  const prefix = secure ? '__Host-' : '';
  const base: CookieOptions = { secure, sameSite: 'lax', path: '/' };
  return {
    session: {
      name: `${prefix}caffio_sid`,
      options: { ...base, httpOnly: true, maxAge: SESSION_ABSOLUTE_SECONDS * 1000 },
    },
    csrf: {
      name: `${prefix}caffio_csrf`,
      // Precisa ser lido pelo JS do front para ir no cabeçalho; não carrega nada sigiloso.
      options: { ...base, httpOnly: false },
    },
  };
}

export type CookieConfig = ReturnType<typeof cookieConfig>;

export function readCookie(req: Request, name: string): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function setSessionCookie(res: Response, config: CookieConfig, sessionId: string): void {
  res.cookie(config.session.name, sessionId, config.session.options);
}

export function clearSessionCookie(res: Response, config: CookieConfig): void {
  const { maxAge: _maxAge, ...options } = config.session.options;
  res.clearCookie(config.session.name, options);
}

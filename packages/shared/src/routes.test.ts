import { describe, expect, it } from 'vitest';
import { homeRouteFor, tokenFromHash, tokenLink, webRoutes } from './routes.js';

describe('links de e-mail', () => {
  it('monta o link com o token no fragmento e lê de volta', () => {
    const link = tokenLink('https://app.caff.io', webRoutes.magicLink, 'abc-DEF_123');
    expect(link).toBe('https://app.caff.io/auth/link#token=abc-DEF_123');
    expect(tokenFromHash(link.slice(link.indexOf('#')))).toBe('abc-DEF_123');
  });

  it('devolve null quando não há token', () => {
    expect(tokenFromHash('')).toBeNull();
    expect(tokenFromHash('#outra=coisa')).toBeNull();
    expect(tokenFromHash('#token=<script>')).toBeNull();
  });
});

describe('página inicial por papel', () => {
  it('manda o cliente para a conta e a equipe para o admin', () => {
    expect(homeRouteFor('CLIENTE')).toBe(webRoutes.account);
    expect(homeRouteFor('OPERADOR')).toBe(webRoutes.admin);
    expect(homeRouteFor('ADMIN')).toBe(webRoutes.admin);
  });
});

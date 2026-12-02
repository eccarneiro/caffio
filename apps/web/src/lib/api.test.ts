import { messageResponseSchema, sessionResponseSchema } from '@caffio/shared';
import { describe, expect, it } from 'vite-plus/test';
import { apiError, CSRF, fakeApi, session } from '../test/helpers';
import { api, ApiError } from './api';

describe('cliente da API', () => {
  it('não busca token CSRF para leitura', async () => {
    const server = fakeApi({ 'GET /api/auth/me': { status: 200, body: session({}) } });

    await expect(api.get('/auth/me', sessionResponseSchema)).resolves.toMatchObject({ mfa: 'OK' });
    expect(server.calls).toEqual(['GET /api/auth/me']);
  });

  it('envia o token CSRF nas mutações e o reaproveita', async () => {
    const server = fakeApi({
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/logout': { status: 204 },
    });

    await api.post('/auth/logout');
    await api.post('/auth/logout');

    expect(server.calls).toEqual([
      'GET /api/auth/csrf',
      'POST /api/auth/logout',
      'POST /api/auth/logout',
    ]);
    expect(server.last.get('POST /api/auth/logout')?.headers.get('x-csrf-token')).toBe(
      'csrf-teste',
    );
  });

  it('busca outro token e repete uma vez quando a API recusa o CSRF', async () => {
    let issued = 0;
    const server = fakeApi({
      'GET /api/auth/csrf': () => ({
        status: 200,
        body: { csrfToken: `csrf-${String(++issued)}` },
      }),
      'POST /api/auth/magic-link': ({ headers }) =>
        headers.get('x-csrf-token') === 'csrf-2'
          ? { status: 202, body: { message: 'Enviado.' } }
          : { status: 403, body: apiError('CSRF_INVALID', 'Token CSRF inválido.') },
    });

    const result = await api.post('/auth/magic-link', { email: 'a@b.co' }, messageResponseSchema);

    expect(result).toEqual({ message: 'Enviado.' });
    expect(server.calls.filter((call) => call.startsWith('POST'))).toHaveLength(2);
  });

  it('não entra em laço se o CSRF continuar inválido', async () => {
    const server = fakeApi({
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/logout': { status: 403, body: apiError('CSRF_INVALID', 'Token inválido.') },
    });

    await expect(api.post('/auth/logout')).rejects.toMatchObject({ code: 'CSRF_INVALID' });
    expect(server.calls.filter((call) => call.startsWith('POST'))).toHaveLength(2);
  });

  it('converte o erro da API em ApiError com código, detalhes e requestId', async () => {
    fakeApi({
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/signup': {
        status: 400,
        body: apiError('VALIDATION_ERROR', 'Dados inválidos.', [
          { path: 'email', message: 'Informe um e-mail válido.' },
        ]),
      },
    });

    const error = await api.post('/auth/signup', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 400,
      requestId: 'req-teste',
      details: [{ path: 'email', message: 'Informe um e-mail válido.' }],
    });
  });

  it('trata resposta fora do contrato como INVALID_RESPONSE', async () => {
    fakeApi({ 'GET /api/auth/me': { status: 200, body: { user: 'qualquer coisa' } } });
    await expect(api.get('/auth/me', sessionResponseSchema)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('trata erro que não é JSON (proxy fora do ar) como INVALID_RESPONSE', async () => {
    fakeApi({ 'GET /api/auth/me': { status: 502 } });
    await expect(api.get('/auth/me', sessionResponseSchema)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 502,
    });
  });
});

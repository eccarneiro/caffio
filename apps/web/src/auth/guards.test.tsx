import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';
import { routes } from '../router';
import { fakeApi, NO_SESSION, renderRoutes, session } from '../test/helpers';

const me = (body: unknown) => ({ 'GET /api/auth/me': { status: 200, body } });

describe('guards de rota', () => {
  it('sem sessão, manda para o login guardando o destino', async () => {
    fakeApi({ 'GET /api/auth/me': NO_SESSION });
    const { router } = renderRoutes(routes, '/conta/seguranca');

    await screen.findByRole('heading', { name: /bom te ver/i });
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.state).toEqual({ from: '/conta/seguranca' });
  });

  it('cliente logado abre a conta', async () => {
    fakeApi(me(session({})));
    renderRoutes(routes, '/conta');
    expect(await screen.findByRole('heading', { name: /sua conta/i })).toBeInTheDocument();
  });

  it('cliente não abre o admin: vê o 403 e nenhum conteúdo da área', async () => {
    fakeApi(me(session({ role: 'CLIENTE' })));
    renderRoutes(routes, '/admin');

    expect(await screen.findByText('403')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /painel da equipe/i })).not.toBeInTheDocument();
  });

  it.each(['OPERADOR', 'ADMIN'] as const)('%s com 2FA concluído abre o admin', async (role) => {
    fakeApi(me(session({ role, twoFactorEnabled: true })));
    renderRoutes(routes, '/admin');
    expect(await screen.findByRole('heading', { name: /painel da equipe/i })).toBeInTheDocument();
  });

  it('com o código de 2FA pendente, qualquer área protegida leva à verificação', async () => {
    fakeApi(me(session({ role: 'ADMIN', mfa: 'REQUIRED', twoFactorEnabled: true })));
    const { router } = renderRoutes(routes, '/admin');

    await screen.findByRole('heading', { name: /confirme que é você/i });
    expect(router.state.location.pathname).toBe('/auth/2fa');
  });

  it('equipe sem 2FA configurado é levada à configuração obrigatória', async () => {
    fakeApi({
      ...me(session({ role: 'OPERADOR', mfa: 'SETUP_REQUIRED' })),
      'GET /api/auth/csrf': { status: 200, body: { csrfToken: 't' } },
      'POST /api/auth/2fa/setup': {
        status: 200,
        body: { secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/Caff.io:x?secret=JBSW' },
      },
    });
    const { router } = renderRoutes(routes, '/conta');

    await screen.findByRole('img', { name: /qr code/i });
    expect(router.state.location.pathname).toBe('/auth/2fa/configurar');
    expect(screen.getByText(/contas da equipe só entram com 2fa/i)).toBeInTheDocument();
  });

  it('quem já está logado não vê a tela de login', async () => {
    fakeApi(me(session({ role: 'ADMIN', twoFactorEnabled: true })));
    const { router } = renderRoutes(routes, '/entrar');

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/admin');
    });
  });

  it('a raiz leva ao login quando não há sessão', async () => {
    fakeApi({ 'GET /api/auth/me': NO_SESSION });
    const { router } = renderRoutes(routes, '/');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/entrar');
    });
  });

  it('endereço desconhecido mostra o 404', async () => {
    fakeApi({});
    renderRoutes(routes, '/nao-existe');
    expect(await screen.findByText('404')).toBeInTheDocument();
  });
});

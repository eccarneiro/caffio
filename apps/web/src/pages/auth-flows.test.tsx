import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vite-plus/test';
import { routes } from '../router';
import { apiError, CSRF, fakeApi, NO_SESSION, renderRoutes, session } from '../test/helpers';

const TOKEN = 'a'.repeat(43);

describe('login', () => {
  it('valida no navegador antes de chamar a API', async () => {
    const server = fakeApi({ 'GET /api/auth/me': NO_SESSION });
    renderRoutes(routes, '/entrar');

    await userEvent.click(await screen.findByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true');
    expect(server.calls.filter((call) => call.startsWith('POST'))).toEqual([]);
  });

  it('entra e volta para a página que a pessoa tinha pedido', async () => {
    const server = fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/login': { status: 200, body: session({}) },
    });
    const { router } = renderRoutes(routes, '/conta/seguranca');

    await userEvent.type(await screen.findByLabelText('E-mail'), '  Dev@Caffio.dev ');
    await userEvent.type(screen.getByLabelText('Senha'), 'uma senha longa');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await screen.findByRole('heading', { name: /senha e segurança/i });
    expect(router.state.location.pathname).toBe('/conta/seguranca');
    // O e-mail vai normalizado, como a API grava.
    expect(server.last.get('POST /api/auth/login')?.body).toEqual({
      email: 'dev@caffio.dev',
      password: 'uma senha longa',
    });
  });

  it('mostra a mensagem da API quando a senha está errada', async () => {
    fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/login': {
        status: 401,
        body: apiError('UNAUTHENTICATED', 'E-mail ou senha incorretos.'),
      },
    });
    renderRoutes(routes, '/entrar');

    await userEvent.type(await screen.findByLabelText('E-mail'), 'dev@caffio.dev');
    await userEvent.type(screen.getByLabelText('Senha'), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('login de equipe com 2FA segue para o código e só então para o admin', async () => {
    const server = fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/login': {
        status: 200,
        body: session({ role: 'ADMIN', mfa: 'REQUIRED', twoFactorEnabled: true }),
      },
      'POST /api/auth/2fa/verify': {
        status: 200,
        body: session({ role: 'ADMIN', twoFactorEnabled: true }),
      },
    });
    const { router } = renderRoutes(routes, '/entrar');

    await userEvent.type(await screen.findByLabelText('E-mail'), 'admin@caffio.dev');
    await userEvent.type(screen.getByLabelText('Senha'), 'caffio-dev-123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await userEvent.type(await screen.findByLabelText('Código do autenticador'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));

    await screen.findByRole('heading', { name: /painel da equipe/i });
    expect(router.state.location.pathname).toBe('/admin');
    expect(server.last.get('POST /api/auth/2fa/verify')?.body).toEqual({ code: '123456' });
  });

  it('pede link de acesso sem senha', async () => {
    const server = fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/magic-link': { status: 202, body: { message: 'Confira a caixa.' } },
    });
    renderRoutes(routes, '/entrar');

    await userEvent.click(await screen.findByRole('button', { name: /entrar sem senha/i }));
    expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('E-mail'), 'dev@caffio.dev');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar link de acesso' }));

    expect(await screen.findByText('Confira a caixa.')).toBeInTheDocument();
    expect(server.last.get('POST /api/auth/magic-link')?.body).toEqual({ email: 'dev@caffio.dev' });
  });
});

describe('cadastro', () => {
  it('mostra o erro por campo devolvido pela API', async () => {
    fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/signup': {
        status: 400,
        body: apiError('VALIDATION_ERROR', 'Dados inválidos.', [
          { path: 'email', message: 'E-mail longo demais.' },
        ]),
      },
    });
    renderRoutes(routes, '/criar-conta');

    await userEvent.type(await screen.findByLabelText('E-mail'), 'dev@caffio.dev');
    await userEvent.type(screen.getByLabelText('Senha'), 'uma senha longa');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText('E-mail longo demais.')).toBeInTheDocument();
  });

  it('recusa senha curta sem chamar a API e, com dados válidos, pede para conferir o e-mail', async () => {
    const server = fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/signup': { status: 202, body: { message: 'Confira a caixa de entrada.' } },
    });
    renderRoutes(routes, '/criar-conta');

    await userEvent.type(await screen.findByLabelText('E-mail'), 'dev@caffio.dev');
    await userEvent.type(screen.getByLabelText('Senha'), 'curta');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText(/pelo menos 10 caracteres\.$/i)).toBeInTheDocument();
    expect(server.calls).not.toContain('POST /api/auth/signup');

    await userEvent.type(screen.getByLabelText('Senha'), ' mas agora longa');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('Confira a caixa de entrada.')).toBeInTheDocument();
  });
});

describe('links de e-mail', () => {
  it('confirma o e-mail com o token do fragmento, uma vez só, e abre a conta', async () => {
    const server = fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/verify-email': { status: 200, body: session({}) },
    });
    window.location.hash = `#token=${TOKEN}`;
    const { router } = renderRoutes(routes, '/auth/confirmar-email');

    await screen.findByRole('heading', { name: /sua conta/i });
    expect(router.state.location.pathname).toBe('/conta');
    expect(server.calls.filter((call) => call === 'POST /api/auth/verify-email')).toHaveLength(1);
    expect(server.last.get('POST /api/auth/verify-email')?.body).toEqual({ token: TOKEN });
  });

  it('link sem token ou expirado explica o que fazer', async () => {
    fakeApi({ 'GET /api/auth/me': NO_SESSION });
    window.location.hash = '';
    renderRoutes(routes, '/auth/link');

    expect(await screen.findByRole('alert')).toHaveTextContent(/expirou ou já foi usado/i);
  });

  it('redefine a senha e volta ao login com o aviso', async () => {
    const server = fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/password/reset': { status: 204 },
    });
    window.location.hash = `#token=${TOKEN}`;
    const { router } = renderRoutes(routes, '/auth/redefinir-senha');

    await userEvent.type(await screen.findByLabelText('Senha nova'), 'outra senha longa');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    expect(await screen.findByText(/senha redefinida/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/entrar');
    });
    expect(server.last.get('POST /api/auth/password/reset')?.body).toEqual({
      token: TOKEN,
      password: 'outra senha longa',
    });
  });
});

describe('ativação do 2FA', () => {
  it('mostra os códigos de recuperação depois de ativar', async () => {
    let enabled = false;
    fakeApi({
      'GET /api/auth/me': () => ({
        status: 200,
        body: session({
          role: 'OPERADOR',
          mfa: enabled ? 'OK' : 'SETUP_REQUIRED',
          twoFactorEnabled: enabled,
        }),
      }),
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/2fa/setup': {
        status: 200,
        body: { secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/Caff.io:x?secret=JBSW' },
      },
      'POST /api/auth/2fa/enable': () => {
        enabled = true;
        return { status: 200, body: { recoveryCodes: ['aaaaa-bbbbb', 'ccccc-ddddd'] } };
      },
    });
    const { router } = renderRoutes(routes, '/auth/2fa/configurar');

    await userEvent.type(await screen.findByLabelText('Código do autenticador'), '654321');
    await userEvent.click(screen.getByRole('button', { name: 'Ativar' }));

    expect(await screen.findByText('aaaaa-bbbbb')).toBeInTheDocument();
    expect(screen.getByText('ccccc-ddddd')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /já guardei/i }));
    await screen.findByRole('heading', { name: /painel da equipe/i });
    expect(router.state.location.pathname).toBe('/admin');
  });
});

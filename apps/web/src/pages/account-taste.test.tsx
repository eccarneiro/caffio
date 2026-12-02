import {
  buildTasteResult,
  type FlavorFamily,
  type SavedTasteProfile,
  type TasteAnswers,
} from '@caffio/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { routes } from '../router';
import { CSRF, fakeApi, NO_SESSION, renderRoutes, session } from '../test/helpers';

const CLASSIC: TasteAnswers = {
  brewMethod: 'PRENSA',
  milk: 'PURO',
  flavors: ['CHOCOLATE', 'CASTANHAS'],
  acidity: 'BAIXA',
  body: 'ENCORPADO',
  adventure: 'FIEL',
  cupsPerDay: 'ATE_1',
};

function saved(
  answers: TasteAnswers,
  overrides: Partial<SavedTasteProfile> = {},
): SavedTasteProfile {
  const result = buildTasteResult(answers);
  return {
    revision: 1,
    profile: result.profile,
    vector: result.vector,
    answers,
    grind: result.grind,
    plan: result.plan,
    updatedAt: '2026-12-02T12:00:00.000Z',
    ...overrides,
  };
}

/** API falsa com o perfil em memória, para os testes verem o efeito das gravações. */
function tasteApi(initial: { profile: SavedTasteProfile | null; exclusions?: FlavorFamily[] }) {
  const state = { profile: initial.profile, exclusions: initial.exclusions ?? [] };
  const server = fakeApi({
    'GET /api/auth/me': { status: 200, body: session({}) },
    'GET /api/auth/csrf': CSRF,
    'GET /api/taste-profile': () => ({ status: 200, body: state }),
    'PUT /api/taste-profile': ({ body }) => {
      const input = body as { answers: TasteAnswers; grind?: string; plan?: string };
      state.profile = saved(input.answers, {
        revision: (state.profile?.revision ?? 0) + 1,
        ...(input.grind && { grind: input.grind as SavedTasteProfile['grind'] }),
        ...(input.plan && { plan: input.plan as SavedTasteProfile['plan'] }),
      });
      return { status: 200, body: state.profile };
    },
    'PUT /api/taste-profile/exclusions': ({ body }) => {
      state.exclusions = (body as { exclusions: FlavorFamily[] }).exclusions;
      return { status: 200, body: { exclusions: state.exclusions } };
    },
  });
  return { server, state };
}

const localResult = (): string | null => window.localStorage.getItem('caffio.paladar');

beforeEach(() => {
  window.localStorage.clear();
});

describe('paladar na conta', () => {
  it('sem perfil, convida a responder o questionário', async () => {
    tasteApi({ profile: null });
    renderRoutes(routes, '/conta/paladar');

    expect(await screen.findByRole('heading', { name: /qual é o seu café/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Descobrir meu café' })).toHaveAttribute(
      'href',
      '/conta/paladar/questionario',
    );
  });

  it('mostra o perfil gravado e salva a troca de moagem mantendo as respostas', async () => {
    const { server } = tasteApi({ profile: saved(CLASSIC) });
    renderRoutes(routes, '/conta/paladar');

    expect(
      await screen.findByRole('heading', { name: /seu perfil é clássico/i }),
    ).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Moagem'), 'GRAOS');

    expect(await screen.findByText('Salvo.')).toBeInTheDocument();
    expect(server.last.get('PUT /api/taste-profile')?.body).toEqual({
      version: 1,
      answers: CLASSIC,
      grind: 'GRAOS',
      plan: 'LITE',
    });
    expect(screen.getByLabelText('Moagem')).toHaveValue('GRAOS');
  });

  it('salva a lista de "nunca me envie"', async () => {
    const { server } = tasteApi({ profile: saved(CLASSIC), exclusions: ['FLORAL'] });
    renderRoutes(routes, '/conta/paladar');

    const save = await screen.findByRole('button', { name: 'Salvar lista' });
    expect(screen.getByRole('checkbox', { name: 'Floral' })).toBeChecked();
    expect(save).toBeDisabled();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Cítricos' }));
    await userEvent.click(save);

    expect(await screen.findByText('Lista salva.')).toBeInTheDocument();
    expect(server.last.get('PUT /api/taste-profile/exclusions')?.body).toEqual({
      exclusions: ['FLORAL', 'CITRICOS'],
    });
  });

  it('avisa quando todos os sabores estão excluídos', async () => {
    tasteApi({
      profile: null,
      exclusions: ['CHOCOLATE', 'CARAMELO', 'CASTANHAS', 'FRUTAS_VERMELHAS', 'CITRICOS'],
    });
    renderRoutes(routes, '/conta/paladar');

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Floral' }));
    expect(screen.getByText(/nenhum café do mês serve/i)).toBeInTheDocument();
  });

  it('refazer o questionário logado parte das respostas atuais e grava na conta', async () => {
    const { server } = tasteApi({ profile: saved(CLASSIC, { grind: 'GRAOS' }) });
    const { router } = renderRoutes(routes, '/conta/paladar/questionario');

    expect(await screen.findByRole('radio', { name: /prensa francesa/i })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /^espresso/i }));
    for (let step = 0; step < 6; step += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Ver meu perfil' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/conta/paladar');
    });
    // Respostas novas, sem moagem nem plano: a API recalcula as sugestões.
    expect(server.last.get('PUT /api/taste-profile')?.body).toEqual({
      version: 1,
      answers: { ...CLASSIC, brewMethod: 'ESPRESSO' },
    });
    expect(await screen.findByLabelText('Moagem')).toHaveValue('FINA');
    // Logado, nada fica no navegador.
    expect(localResult()).toBeNull();
  });
});

describe('questionário respondido antes do login', () => {
  it('é gravado na conta sem perfil e some do navegador', async () => {
    const local = { ...buildTasteResult(CLASSIC), grind: 'GRAOS' as const };
    window.localStorage.setItem('caffio.paladar', JSON.stringify(local));
    const { server, state } = tasteApi({ profile: null });
    renderRoutes(routes, '/conta');

    await waitFor(() => {
      expect(state.profile).toMatchObject({ profile: 'CLASSICO', grind: 'GRAOS' });
    });
    await waitFor(() => {
      expect(localResult()).toBeNull();
    });
    expect(await screen.findByText('Clássico')).toBeInTheDocument();
    // Modo estrito roda os efeitos duas vezes: a gravação acontece uma só.
    expect(server.calls.filter((call) => call === 'PUT /api/taste-profile')).toHaveLength(1);
  });

  it('não sobrescreve o perfil que a conta já tem; só limpa o navegador', async () => {
    window.localStorage.setItem('caffio.paladar', JSON.stringify(buildTasteResult(CLASSIC)));
    const fruity: TasteAnswers = {
      ...CLASSIC,
      flavors: ['CITRICOS'],
      acidity: 'ALTA',
      body: 'LEVE',
    };
    const { server } = tasteApi({ profile: saved(fruity) });
    renderRoutes(routes, '/conta');

    expect(await screen.findByText('Frutado')).toBeInTheDocument();
    await waitFor(() => {
      expect(localResult()).toBeNull();
    });
    expect(server.calls).not.toContain('PUT /api/taste-profile');
  });

  it('se a gravação falhar, o resultado continua no navegador para tentar de novo', async () => {
    window.localStorage.setItem('caffio.paladar', JSON.stringify(buildTasteResult(CLASSIC)));
    const server = fakeApi({
      'GET /api/auth/me': { status: 200, body: session({}) },
      'GET /api/auth/csrf': CSRF,
      'GET /api/taste-profile': { status: 200, body: { profile: null, exclusions: [] } },
      'PUT /api/taste-profile': { status: 500 },
    });
    renderRoutes(routes, '/conta');

    await waitFor(() => {
      expect(server.calls).toContain('PUT /api/taste-profile');
    });
    expect(localResult()).not.toBeNull();
  });
});

describe('cadastro com perfil de paladar', () => {
  const signupApi = () =>
    fakeApi({
      'GET /api/auth/me': NO_SESSION,
      'GET /api/auth/csrf': CSRF,
      'POST /api/auth/signup': { status: 202, body: { message: 'Confira a caixa de entrada.' } },
    });

  async function fillAndSubmit(): Promise<void> {
    await userEvent.type(await screen.findByLabelText('E-mail'), 'dev@caffio.dev');
    await userEvent.type(screen.getByLabelText('Senha'), 'uma senha longa');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    await screen.findByText('Confira a caixa de entrada.');
  }

  it('envia o perfil respondido antes e avisa que ele vai junto', async () => {
    window.localStorage.setItem(
      'caffio.paladar',
      JSON.stringify({ ...buildTasteResult(CLASSIC), plan: 'PRO' }),
    );
    const server = signupApi();
    renderRoutes(routes, '/criar-conta');

    expect(
      await screen.findByText(/perfil de paladar \(clássico\) vai junto/i),
    ).toBeInTheDocument();
    await fillAndSubmit();

    expect(server.last.get('POST /api/auth/signup')?.body).toEqual({
      email: 'dev@caffio.dev',
      password: 'uma senha longa',
      taste: { version: 1, answers: CLASSIC, grind: 'GROSSA', plan: 'PRO' },
    });
    // Fica no navegador até entrar na conta: a confirmação pode acontecer em outro aparelho.
    expect(localResult()).not.toBeNull();
  });

  it('sem questionário respondido, o cadastro segue como antes', async () => {
    const server = signupApi();
    renderRoutes(routes, '/criar-conta');
    await fillAndSubmit();

    expect(server.last.get('POST /api/auth/signup')?.body).toEqual({
      email: 'dev@caffio.dev',
      password: 'uma senha longa',
    });
  });

  it('resultado adulterado no navegador não é enviado', async () => {
    window.localStorage.setItem(
      'caffio.paladar',
      JSON.stringify({ ...buildTasteResult(CLASSIC), profile: 'GOURMET' }),
    );
    const server = signupApi();
    renderRoutes(routes, '/criar-conta');
    await fillAndSubmit();

    expect(server.last.get('POST /api/auth/signup')?.body).not.toHaveProperty('taste');
  });
});

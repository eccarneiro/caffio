import { buildTasteResult, type TasteAnswers, tasteResultSchema } from '@caffio/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { routes } from '../router';
import { fakeApi, renderRoutes } from '../test/helpers';

const QUIZ = '/descubra-seu-cafe';
const RESULT = '/descubra-seu-cafe/resultado';

const ANSWERS: TasteAnswers = {
  brewMethod: 'PRENSA',
  milk: 'PURO',
  flavors: ['CHOCOLATE', 'CASTANHAS'],
  acidity: 'BAIXA',
  body: 'ENCORPADO',
  adventure: 'FIEL',
  cupsPerDay: 'ATE_1',
};

const stored = (): unknown => JSON.parse(window.localStorage.getItem('caffio.paladar') ?? 'null');

async function pick(option: RegExp | string, kind: 'radio' | 'checkbox' = 'radio'): Promise<void> {
  await userEvent.click(screen.getByRole(kind, { name: option }));
}

async function next(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: /continuar|ver meu perfil/i }));
}

beforeEach(() => {
  window.localStorage.clear();
  // O questionário é público: nenhuma chamada à API deve acontecer.
  fakeApi({});
});

describe('questionário de paladar', () => {
  it('percorre as 7 perguntas, calcula o perfil e guarda o resultado no navegador', async () => {
    const server = fakeApi({});
    const { router } = renderRoutes(routes, QUIZ);

    await screen.findByRole('heading', { name: 'Como você prepara seu café?' });
    await pick(/prensa francesa/i);
    await next();
    await pick(/^puro/i);
    await next();
    await pick(/^chocolate/i, 'checkbox');
    await pick(/^castanhas/i, 'checkbox');
    await next();
    expect(screen.getByText(/acidez não é azedo/i)).toBeInTheDocument();
    await pick(/^pouca/i);
    await next();
    await pick(/^encorpado/i);
    await next();
    await pick(/sei o que eu gosto/i);
    await next();
    await pick(/até uma/i);
    await next();

    expect(
      await screen.findByRole('heading', { name: /seu perfil é clássico/i }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(RESULT);
    expect(screen.getByText('Chocolate e Castanhas')).toBeInTheDocument();
    expect(screen.getByLabelText('Plano')).toHaveValue('LITE');
    expect(screen.getByLabelText('Moagem')).toHaveValue('GROSSA');

    expect(tasteResultSchema.parse(stored())).toEqual(buildTasteResult(ANSWERS));
    expect(window.localStorage.getItem('caffio.paladar.rascunho')).toBeNull();
    expect(server.calls).toEqual([]);
  });

  it('não avança sem resposta', async () => {
    renderRoutes(routes, QUIZ);
    await userEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Escolha uma opção para continuar.');
    expect(
      screen.getByRole('heading', { name: 'Como você prepara seu café?' }),
    ).toBeInTheDocument();
  });

  it('aceita no máximo dois sabores', async () => {
    window.localStorage.setItem(
      'caffio.paladar.rascunho',
      JSON.stringify({ brewMethod: 'COADO', milk: 'PURO' }),
    );
    renderRoutes(routes, QUIZ);

    // Com o rascunho, retoma direto na primeira pergunta sem resposta.
    await screen.findByRole('heading', { name: /que sabores/i });
    await pick(/^chocolate/i, 'checkbox');
    await pick(/^floral/i, 'checkbox');

    expect(screen.getByRole('checkbox', { name: /^caramelo/i })).toBeDisabled();
    expect(screen.getByText('2 de 2 escolhidos')).toBeInTheDocument();

    await pick(/^floral/i, 'checkbox');
    expect(screen.getByRole('checkbox', { name: /^caramelo/i })).toBeEnabled();
  });

  it('Voltar mantém a resposta já dada', async () => {
    renderRoutes(routes, QUIZ);
    await screen.findByRole('heading', { name: 'Como você prepara seu café?' });
    await pick(/^moka/i);
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));

    expect(screen.getByRole('radio', { name: /^moka/i })).toBeChecked();
  });

  it('quem pede surpresa sai como Explorador', async () => {
    window.localStorage.setItem(
      'caffio.paladar.rascunho',
      JSON.stringify({ ...ANSWERS, adventure: undefined, cupsPerDay: undefined }),
    );
    renderRoutes(routes, QUIZ);

    await screen.findByRole('heading', { name: /quanto você quer variar/i });
    await pick(/me surpreenda/i);
    await next();
    await pick(/três ou mais/i);
    await next();

    expect(
      await screen.findByRole('heading', { name: /seu perfil é explorador/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Plano')).toHaveValue('MAX');
  });

  it('ignora rascunho corrompido e começa do zero', async () => {
    window.localStorage.setItem('caffio.paladar.rascunho', '{"brewMethod":"CHALEIRA"');
    renderRoutes(routes, QUIZ);
    expect(
      await screen.findByRole('heading', { name: 'Como você prepara seu café?' }),
    ).toBeInTheDocument();
  });
});

describe('resultado do paladar', () => {
  it('sem resultado guardado, leva ao questionário', async () => {
    const { router } = renderRoutes(routes, RESULT);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(QUIZ);
    });
  });

  it('descarta resultado de outra versão ou adulterado', async () => {
    window.localStorage.setItem(
      'caffio.paladar',
      JSON.stringify({ ...buildTasteResult(ANSWERS), version: 0 }),
    );
    const { router } = renderRoutes(routes, RESULT);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(QUIZ);
    });
  });

  it('plano e moagem são editáveis e a troca fica guardada', async () => {
    window.localStorage.setItem('caffio.paladar', JSON.stringify(buildTasteResult(ANSWERS)));
    renderRoutes(routes, RESULT);

    await userEvent.selectOptions(await screen.findByLabelText('Plano'), 'PRO');
    await userEvent.selectOptions(screen.getByLabelText('Moagem'), 'GRAOS');

    expect(stored()).toMatchObject({ plan: 'PRO', grind: 'GRAOS', profile: 'CLASSICO' });
    // A sugestão original continua identificada na lista.
    expect(screen.getByRole('option', { name: /lite.*\(sugerido\)/i })).toBeInTheDocument();
  });

  it('Ajustar respostas reabre o questionário preenchido', async () => {
    window.localStorage.setItem('caffio.paladar', JSON.stringify(buildTasteResult(ANSWERS)));
    renderRoutes(routes, RESULT);

    await userEvent.click(await screen.findByRole('link', { name: 'Ajustar respostas' }));

    expect(await screen.findByRole('radio', { name: /prensa francesa/i })).toBeChecked();
  });

  it('o convite para criar conta leva ao cadastro', async () => {
    window.localStorage.setItem('caffio.paladar', JSON.stringify(buildTasteResult(ANSWERS)));
    renderRoutes(routes, RESULT);
    expect(await screen.findByRole('link', { name: 'Criar conta' })).toHaveAttribute(
      'href',
      '/criar-conta',
    );
  });
});

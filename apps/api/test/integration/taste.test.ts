import {
  apiErrorResponseSchema,
  buildTasteResult,
  savedTasteProfileSchema,
  type TasteAnswers,
  tasteProfileResponseSchema,
} from '@caffio/shared';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Browser, createStack, PASSWORD, type Stack, tokenIn } from './stack.js';

const CLASSIC: TasteAnswers = {
  brewMethod: 'PRENSA',
  milk: 'PURO',
  flavors: ['CHOCOLATE', 'CASTANHAS'],
  acidity: 'BAIXA',
  body: 'ENCORPADO',
  adventure: 'FIEL',
  cupsPerDay: 'ATE_1',
};
const FRUITY: TasteAnswers = {
  ...CLASSIC,
  flavors: ['FRUTAS_VERMELHAS', 'CITRICOS'],
  acidity: 'ALTA',
  body: 'LEVE',
};

const input = (answers: TasteAnswers, extra: object = {}) => ({ version: 1, answers, ...extra });
const errorCode = (res: Response) => apiErrorResponseSchema.parse(res.body).error.code;

describe('perfil de paladar', () => {
  let stack: Stack;
  const ada = 'ada@example.com';

  beforeAll(async () => {
    stack = await createStack();
  });
  afterAll(async () => {
    await stack.close();
  });
  beforeEach(async () => {
    await stack.reset();
  });

  async function loginAs(email: string): Promise<Browser> {
    const browser = await stack.browser();
    await browser.post('/auth/login', { email, password: PASSWORD }).expect(200);
    return browser;
  }

  async function signedIn(email = ada): Promise<Browser> {
    await stack.createUser(email);
    return loginAs(email);
  }

  const read = async (browser: Browser) =>
    tasteProfileResponseSchema.parse((await browser.get('/taste-profile').expect(200)).body);

  it('exige sessão para ler e para gravar', async () => {
    const browser = await stack.browser();
    expect(errorCode(await browser.get('/taste-profile').expect(401))).toBe('UNAUTHENTICATED');
    expect(errorCode(await browser.put('/taste-profile', input(CLASSIC)).expect(401))).toBe(
      'UNAUTHENTICATED',
    );
  });

  it('quem nunca respondeu não tem perfil nem exclusões', async () => {
    expect(await read(await signedIn())).toEqual({ profile: null, exclusions: [] });
  });

  it('grava o perfil calculado pela API, ignorando perfil e vetor enviados pelo cliente', async () => {
    const browser = await signedIn();
    const forged = { profile: 'EXPLORADOR', vector: { acidity: 10 } };

    const res = await browser.put('/taste-profile', input(CLASSIC, forged)).expect(200);

    const expected = buildTasteResult(CLASSIC);
    expect(savedTasteProfileSchema.parse(res.body)).toMatchObject({
      revision: 1,
      profile: 'CLASSICO',
      vector: expected.vector,
      answers: CLASSIC,
      grind: 'GROSSA',
      plan: 'LITE',
    });
    expect((await read(browser)).profile?.revision).toBe(1);
  });

  it('versiona: cada mudança vira uma revisão nova e o histórico fica guardado', async () => {
    const browser = await signedIn();
    const user = await stack.prisma.user.findUniqueOrThrow({ where: { email: ada } });

    await browser.put('/taste-profile', input(CLASSIC)).expect(200);
    // Mesmo conteúdo: não gera revisão.
    const same = await browser.put('/taste-profile', input(CLASSIC)).expect(200);
    expect(savedTasteProfileSchema.parse(same.body).revision).toBe(1);
    // Só a moagem e o plano: revisão de edição, mesmo perfil.
    await browser
      .put('/taste-profile', input(CLASSIC, { grind: 'GRAOS', plan: 'PRO' }))
      .expect(200);
    // Questionário refeito: revisão de questionário, perfil novo.
    await browser.put('/taste-profile', input(FRUITY)).expect(200);

    const history = await stack.prisma.tasteProfile.findMany({
      where: { userId: user.id },
      orderBy: { revision: 'asc' },
    });
    expect(history.map((row) => [row.revision, row.source, row.profile, row.grind])).toEqual([
      [1, 'QUESTIONARIO', 'CLASSICO', 'GROSSA'],
      [2, 'EDICAO', 'CLASSICO', 'GRAOS'],
      [3, 'QUESTIONARIO', 'FRUTADO', 'GROSSA'],
    ]);
    expect((await read(browser)).profile).toMatchObject({ revision: 3, profile: 'FRUTADO' });
  });

  it('gravações simultâneas não se atropelam nem duplicam revisão', async () => {
    const browser = await signedIn();
    const results = await Promise.all([
      browser.put('/taste-profile', input(CLASSIC)),
      browser.put('/taste-profile', input(FRUITY)),
    ]);
    expect(results.map((res) => res.status)).toEqual([200, 200]);
    const revisions = (await stack.prisma.tasteProfile.findMany()).map((row) => row.revision);
    expect(revisions.sort()).toEqual([1, 2]);
  });

  it('recusa respostas inválidas e questionário de outra versão', async () => {
    const browser = await signedIn();
    const invalid = [
      { ...input(CLASSIC), version: 0 },
      input({ ...CLASSIC, flavors: [] }),
      input({ ...CLASSIC, flavors: ['CHOCOLATE', 'CARAMELO', 'FLORAL'] }),
      input({ ...CLASSIC, acidity: 'ESTRATOSFERICA' } as unknown as TasteAnswers),
      input(CLASSIC, { grind: 'PO' }),
    ];
    for (const body of invalid) {
      expect(errorCode(await browser.put('/taste-profile', body).expect(400))).toBe(
        'VALIDATION_ERROR',
      );
    }
    expect((await read(browser)).profile).toBeNull();
  });

  it('exige o token CSRF para gravar', async () => {
    const browser = await signedIn();
    const res = await browser.agent.put('/api/taste-profile').send(input(CLASSIC)).expect(403);
    expect(errorCode(res)).toBe('CSRF_INVALID');
  });

  it('cada pessoa só enxerga e altera o próprio perfil', async () => {
    const adaBrowser = await signedIn(ada);
    const bobBrowser = await signedIn('bob@example.com');
    await adaBrowser.put('/taste-profile', input(CLASSIC)).expect(200);
    await adaBrowser.put('/taste-profile/exclusions', { exclusions: ['FLORAL'] }).expect(200);

    expect(await read(bobBrowser)).toEqual({ profile: null, exclusions: [] });
    await bobBrowser.put('/taste-profile', input(FRUITY)).expect(200);
    expect((await read(adaBrowser)).profile?.profile).toBe('CLASSICO');
  });

  describe('exclusões ("nunca me envie")', () => {
    it('substitui a lista inteira a cada gravação', async () => {
      const browser = await signedIn();

      await browser
        .put('/taste-profile/exclusions', { exclusions: ['CITRICOS', 'FLORAL'] })
        .expect(200);
      expect((await read(browser)).exclusions.sort()).toEqual(['CITRICOS', 'FLORAL']);

      const res = await browser
        .put('/taste-profile/exclusions', { exclusions: ['FLORAL', 'CARAMELO'] })
        .expect(200);
      expect((res.body as { exclusions: string[] }).exclusions.sort()).toEqual([
        'CARAMELO',
        'FLORAL',
      ]);

      await browser.put('/taste-profile/exclusions', { exclusions: [] }).expect(200);
      expect((await read(browser)).exclusions).toEqual([]);
    });

    it('não depende de ter respondido o questionário, e recusa sabor inválido ou repetido', async () => {
      const browser = await signedIn();
      for (const exclusions of [['ALHO'], ['FLORAL', 'FLORAL']]) {
        expect(
          errorCode(await browser.put('/taste-profile/exclusions', { exclusions }).expect(400)),
        ).toBe('VALIDATION_ERROR');
      }
      await browser.put('/taste-profile/exclusions', { exclusions: ['FLORAL'] }).expect(200);
      expect(await read(browser)).toEqual({ profile: null, exclusions: ['FLORAL'] });
    });
  });

  describe('vínculo no cadastro', () => {
    const signup = (browser: Browser, taste?: object) =>
      browser.post('/auth/signup', { email: ada, password: PASSWORD, ...(taste && { taste }) });

    async function confirm(browser: Browser, already = 0): Promise<void> {
      const token = tokenIn(await stack.outbox.next(ada, already));
      await browser.post('/auth/verify-email', { token }).expect(200);
    }

    it('o perfil respondido antes do cadastro já nasce na conta', async () => {
      const browser = await stack.browser();
      await signup(browser, input(FRUITY, { grind: 'GRAOS' })).expect(202);
      await confirm(browser);

      expect((await read(browser)).profile).toMatchObject({
        revision: 1,
        profile: 'FRUTADO',
        grind: 'GRAOS',
      });
    });

    it('cadastro sem perfil continua funcionando', async () => {
      const browser = await stack.browser();
      await signup(browser).expect(202);
      await confirm(browser);
      expect((await read(browser)).profile).toBeNull();
    });

    it('perfil inválido no cadastro é recusado antes de criar a conta', async () => {
      const browser = await stack.browser();
      const res = await signup(browser, { version: 1, answers: { brewMethod: 'COADO' } });
      expect(res.status).toBe(400);
      expect(await stack.prisma.user.count()).toBe(0);
    });

    it('recadastro de conta não confirmada troca o perfil: nada do pedido anterior sobra', async () => {
      const stranger = await stack.browser();
      await signup(stranger, input(CLASSIC)).expect(202);

      const owner = await stack.browser();
      await signup(owner, input(FRUITY)).expect(202);
      await confirm(owner, 1);
      expect((await read(owner)).profile).toMatchObject({ revision: 1, profile: 'FRUTADO' });
      expect(await stack.prisma.tasteProfile.count()).toBe(1);
    });

    it('recadastro sem perfil apaga o perfil do pedido anterior', async () => {
      await signup(await stack.browser(), input(CLASSIC)).expect(202);
      const owner = await stack.browser();
      await signup(owner).expect(202);
      await confirm(owner, 1);
      expect((await read(owner)).profile).toBeNull();
    });

    it('cadastro com e-mail já confirmado não toca no perfil existente', async () => {
      const owner = await signedIn(ada);
      await owner.put('/taste-profile', input(CLASSIC)).expect(200);
      await owner.put('/taste-profile/exclusions', { exclusions: ['CITRICOS'] }).expect(200);

      // Alguém tenta se cadastrar com o e-mail da Ada, mandando outro perfil.
      await signup(await stack.browser(), input(FRUITY)).expect(202);

      expect(await read(owner)).toMatchObject({
        profile: { revision: 1, profile: 'CLASSICO' },
        exclusions: ['CITRICOS'],
      });
    });
  });
});

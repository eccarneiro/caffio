import { describe, expect, it } from 'vitest';
import {
  buildTasteResult,
  classifyProfile,
  PROFILE_ARCHETYPES,
  tasteResultSchema,
  vectorFromAnswers,
} from './profile.js';
import { suggestGrind, suggestPlan, type TasteAnswers, tasteAnswersSchema } from './quiz.js';
import { FLAVOR_FAMILIES, tasteDistance, tasteMatch } from './vector.js';

const answers = (overrides: Partial<TasteAnswers> = {}): TasteAnswers => ({
  brewMethod: 'COADO',
  milk: 'PURO',
  flavors: ['CHOCOLATE'],
  acidity: 'MEDIA',
  body: 'MEDIO',
  adventure: 'FIEL',
  cupsPerDay: 'DUAS',
  ...overrides,
});

describe('respostas do questionário', () => {
  it('exige de 1 a 2 sabores, sem repetir', () => {
    expect(tasteAnswersSchema.safeParse(answers({ flavors: [] })).success).toBe(false);
    expect(tasteAnswersSchema.safeParse(answers({ flavors: ['FLORAL', 'FLORAL'] })).success).toBe(
      false,
    );
    expect(
      tasteAnswersSchema.safeParse(answers({ flavors: ['FLORAL', 'CITRICOS', 'CARAMELO'] }))
        .success,
    ).toBe(false);
    expect(tasteAnswersSchema.safeParse(answers({ flavors: ['FLORAL', 'CITRICOS'] })).success).toBe(
      true,
    );
  });
});

describe('vetor a partir das respostas', () => {
  it('fica sempre entre 0 e 10, em qualquer combinação extrema', () => {
    const extremes = [
      answers({
        milk: 'COM_LEITE',
        acidity: 'BAIXA',
        body: 'ENCORPADO',
        flavors: ['CHOCOLATE', 'CASTANHAS'],
      }),
      answers({ acidity: 'ALTA', body: 'LEVE', flavors: ['CITRICOS', 'FRUTAS_VERMELHAS'] }),
      answers({ flavors: ['CARAMELO', 'CHOCOLATE'] }),
    ];
    for (const item of extremes) {
      const vector = vectorFromAnswers(item);
      const scores = [
        vector.acidity,
        vector.body,
        vector.sweetness,
        ...Object.values(vector.flavors),
      ];
      expect(Math.min(...scores)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...scores)).toBeLessThanOrEqual(10);
    }
  });

  it('dá a nota mais alta ao sabor escolhido e uma nota média aos vizinhos dele', () => {
    const { flavors } = vectorFromAnswers(answers({ flavors: ['CHOCOLATE'] }));
    expect(flavors.CHOCOLATE).toBeGreaterThan(flavors.CARAMELO);
    expect(flavors.CARAMELO).toBeGreaterThan(flavors.CITRICOS);
    expect(Object.keys(flavors).sort()).toEqual([...FLAVOR_FAMILIES].sort());
  });

  it('com leite pede mais corpo e menos acidez do que puro', () => {
    const pure = vectorFromAnswers(answers({ milk: 'PURO' }));
    const milk = vectorFromAnswers(answers({ milk: 'COM_LEITE' }));
    expect(milk.body).toBeGreaterThan(pure.body);
    expect(milk.acidity).toBeLessThan(pure.acidity);
  });
});

describe('classificação do perfil', () => {
  it('quem gosta de achocolatado, encorpado e pouco ácido é Clássico', () => {
    const result = buildTasteResult(
      answers({ flavors: ['CHOCOLATE', 'CASTANHAS'], acidity: 'BAIXA', body: 'ENCORPADO' }),
    );
    expect(result.profile).toBe('CLASSICO');
  });

  it('quem gosta de frutado, leve e ácido é Frutado', () => {
    const result = buildTasteResult(
      answers({ flavors: ['FRUTAS_VERMELHAS', 'CITRICOS'], acidity: 'ALTA', body: 'LEVE' }),
    );
    expect(result.profile).toBe('FRUTADO');
  });

  it('quem fica no meio do caminho é Equilibrado', () => {
    const result = buildTasteResult(
      answers({ flavors: ['CARAMELO', 'FRUTAS_VERMELHAS'], adventure: 'VARIAR' }),
    );
    expect(result.profile).toBe('EQUILIBRADO');
  });

  it('quem pede surpresa é Explorador, mesmo com gosto de Clássico', () => {
    const classic = answers({ flavors: ['CHOCOLATE'], acidity: 'BAIXA', body: 'ENCORPADO' });
    expect(buildTasteResult(classic).profile).toBe('CLASSICO');
    expect(buildTasteResult({ ...classic, adventure: 'SURPRESA' }).profile).toBe('EXPLORADOR');
  });

  it('cada vetor de referência é classificado como o próprio perfil', () => {
    for (const [kind, vector] of Object.entries(PROFILE_ARCHETYPES)) {
      expect(classifyProfile(vector, 'FIEL')).toBe(kind);
    }
  });
});

describe('sugestões', () => {
  it('a moagem acompanha o método de preparo', () => {
    expect(suggestGrind('COADO')).toBe('MEDIA');
    expect(suggestGrind('PRENSA')).toBe('GROSSA');
    expect(suggestGrind('ESPRESSO')).toBe('FINA');
    expect(suggestGrind('MOKA')).toBe('MEDIA_FINA');
    expect(suggestGrind('AEROPRESS')).toBe('MEDIA_FINA');
    expect(suggestGrind('MOEDOR_PROPRIO')).toBe('GRAOS');
  });

  it('o plano acompanha o consumo', () => {
    expect(suggestPlan('ATE_1')).toBe('LITE');
    expect(suggestPlan('DUAS')).toBe('PRO');
    expect(suggestPlan('TRES_OU_MAIS')).toBe('MAX');
  });

  it('o resultado completo passa no próprio schema', () => {
    const result = buildTasteResult(answers({ brewMethod: 'PRENSA', cupsPerDay: 'ATE_1' }));
    expect(tasteResultSchema.parse(result)).toEqual(result);
    expect(result).toMatchObject({ grind: 'GROSSA', plan: 'LITE' });
  });
});

describe('distância entre vetores', () => {
  const classic = PROFILE_ARCHETYPES.CLASSICO;
  const fruity = PROFILE_ARCHETYPES.FRUTADO;
  const balanced = PROFILE_ARCHETYPES.EQUILIBRADO;

  it('é zero para vetores iguais e simétrica', () => {
    expect(tasteDistance(classic, classic)).toBe(0);
    expect(tasteMatch(classic, classic)).toBe(100);
    expect(tasteDistance(classic, fruity)).toBeCloseTo(tasteDistance(fruity, classic));
  });

  it('o Equilibrado fica entre o Clássico e o Frutado', () => {
    expect(tasteDistance(classic, balanced)).toBeLessThan(tasteDistance(classic, fruity));
    expect(tasteMatch(classic, balanced)).toBeGreaterThan(tasteMatch(classic, fruity));
  });
});

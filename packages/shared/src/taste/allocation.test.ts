import { describe, expect, it } from 'vitest';
import {
  allocateCycle,
  type AllocationLot,
  type AllocationSubscriber,
  isLotExcluded,
  rankLots,
} from './allocation.js';
import { PROFILE_ARCHETYPES } from './profile.js';
import type { TasteVector } from './vector.js';

const { CLASSICO, EQUILIBRADO, FRUTADO } = PROFILE_ARCHETYPES;

/** Lote experimental do mês: floral e ácido, diferente de todos os perfis de referência. */
const WILD: TasteVector = {
  acidity: 7,
  body: 4,
  sweetness: 8,
  flavors: { CHOCOLATE: 1, CARAMELO: 5, CASTANHAS: 1, FRUTAS_VERMELHAS: 5, CITRICOS: 5, FLORAL: 9 },
};

const lot = (
  id: string,
  targetProfile: AllocationLot['targetProfile'],
  vector: TasteVector,
  stock = 100,
): AllocationLot => ({ id, targetProfile, vector, stock });

/** O ciclo padrão: um lote por perfil. */
const cycle = (stock: Partial<Record<string, number>> = {}): AllocationLot[] => [
  lot('lote-classico', 'CLASSICO', CLASSICO, stock['lote-classico']),
  lot('lote-equilibrado', 'EQUILIBRADO', EQUILIBRADO, stock['lote-equilibrado']),
  lot('lote-frutado', 'FRUTADO', FRUTADO, stock['lote-frutado']),
  lot('lote-explorador', 'EXPLORADOR', WILD, stock['lote-explorador']),
];

const subscriber = (overrides: Partial<AllocationSubscriber> = {}): AllocationSubscriber => ({
  id: 'ana',
  profile: 'CLASSICO',
  vector: CLASSICO,
  exclusions: [],
  coffees: 1,
  priority: 1,
  ...overrides,
});

const lotsOf = (result: ReturnType<typeof allocateCycle>, id: string): string[] =>
  result.allocations.find((a) => a.subscriberId === id)?.items.map((item) => item.lotId) ?? [];

describe('alocação: caso comum', () => {
  it('quem gosta de achocolatado recebe o lote Clássico, nunca o Frutado', () => {
    const result = allocateCycle([subscriber()], cycle());
    expect(result.allocations[0]).toMatchObject({
      items: [{ lotId: 'lote-classico', reason: 'PERFIL', match: 100 }],
      missing: 0,
      issue: null,
    });
  });

  it('o Pro recebe o lote do perfil e o vizinho mais próximo', () => {
    const result = allocateCycle([subscriber({ coffees: 2 })], cycle());
    expect(result.allocations[0]?.items).toMatchObject([
      { lotId: 'lote-classico', reason: 'PERFIL' },
      { lotId: 'lote-equilibrado', reason: 'VIZINHO' },
    ]);
  });

  it('devolve a distribuição por lote e o estoque que sobrou', () => {
    const result = allocateCycle(
      [
        subscriber({ id: 'ana', coffees: 2 }),
        subscriber({ id: 'bia', profile: 'FRUTADO', vector: FRUTADO }),
      ],
      cycle({ 'lote-classico': 5 }),
    );
    expect(result.distribution).toEqual({
      'lote-classico': 1,
      'lote-equilibrado': 1,
      'lote-frutado': 1,
      'lote-explorador': 0,
    });
    expect(result.remainingStock['lote-classico']).toBe(4);
  });

  it('é determinística: a ordem de entrada não muda o resultado', () => {
    const people = [
      subscriber({ id: 'ana', priority: 2 }),
      subscriber({ id: 'bia', priority: 1 }),
      subscriber({ id: 'caio', priority: 2 }),
    ];
    const lots = cycle({ 'lote-classico': 2 });
    const forward = allocateCycle(people, lots);
    const backward = allocateCycle([...people].reverse(), [...lots].reverse());
    expect(backward.allocations).toEqual(forward.allocations);
    expect(backward.remainingStock).toEqual(forward.remainingStock);
  });

  it('não altera os dados de entrada', () => {
    const lots = cycle({ 'lote-classico': 1 });
    allocateCycle([subscriber()], lots);
    expect(lots[0]?.stock).toBe(1);
  });
});

describe('alocação: empate', () => {
  it('entre dois lotes à mesma distância, ganha o que foi escolhido para o perfil da pessoa', () => {
    const lots = [
      lot('a-gemeo', 'EQUILIBRADO', CLASSICO),
      lot('z-do-perfil', 'CLASSICO', CLASSICO),
    ];
    expect(rankLots(subscriber(), lots).map((l) => l.id)).toEqual(['z-do-perfil', 'a-gemeo']);
  });

  it('persistindo o empate, ganha o menor id, em qualquer ordem de entrada', () => {
    const lots = [lot('lote-b', 'CLASSICO', CLASSICO), lot('lote-a', 'CLASSICO', CLASSICO)];
    expect(lotsOf(allocateCycle([subscriber()], lots), 'ana')).toEqual(['lote-a']);
    expect(lotsOf(allocateCycle([subscriber()], [...lots].reverse()), 'ana')).toEqual(['lote-a']);
  });

  it('entre assinantes com a mesma prioridade, o último pacote vai para o menor id', () => {
    const result = allocateCycle(
      [subscriber({ id: 'bia' }), subscriber({ id: 'ana' })],
      cycle({ 'lote-classico': 1 }),
    );
    expect(lotsOf(result, 'ana')).toEqual(['lote-classico']);
    expect(lotsOf(result, 'bia')).toEqual(['lote-equilibrado']);
  });
});

describe('alocação: lote esgotado', () => {
  it('quem tem prioridade fica com o último pacote; o seguinte recebe o vizinho', () => {
    const result = allocateCycle(
      [subscriber({ id: 'novato', priority: 9 }), subscriber({ id: 'veterana', priority: 1 })],
      cycle({ 'lote-classico': 1 }),
    );
    expect(lotsOf(result, 'veterana')).toEqual(['lote-classico']);
    expect(lotsOf(result, 'novato')).toEqual(['lote-equilibrado']);
    expect(result.allocations.every((a) => a.issue === null)).toBe(true);
  });

  it('sem estoque em nenhum lote compatível, registra SEM_ESTOQUE e quantos pacotes faltaram', () => {
    const lots = cycle({
      'lote-classico': 1,
      'lote-equilibrado': 0,
      'lote-frutado': 0,
      'lote-explorador': 0,
    });
    const result = allocateCycle(
      [subscriber({ id: 'ana', coffees: 2 }), subscriber({ id: 'bia', priority: 2 })],
      lots,
    );
    expect(result.allocations).toMatchObject([
      {
        subscriberId: 'ana',
        items: [{ lotId: 'lote-classico' }],
        missing: 1,
        issue: 'SEM_ESTOQUE',
      },
      { subscriberId: 'bia', items: [], missing: 1, issue: 'SEM_ESTOQUE' },
    ]);
  });

  it('nunca aloca mais do que o estoque', () => {
    const people = Array.from({ length: 10 }, (_, i) =>
      subscriber({ id: `p${String(i)}`, priority: i, coffees: 2 }),
    );
    const result = allocateCycle(
      people,
      cycle({ 'lote-classico': 3, 'lote-equilibrado': 3, 'lote-frutado': 3, 'lote-explorador': 3 }),
    );
    expect(Object.values(result.remainingStock).every((left) => left >= 0)).toBe(true);
    expect(Object.values(result.distribution).reduce((a, b) => a + b, 0)).toBe(12);
    expect(result.allocations.reduce((sum, a) => sum + a.missing, 0)).toBe(8);
  });

  it('faltando lotes diferentes, repete o melhor em vez de deixar o pacote sem café', () => {
    const result = allocateCycle(
      [subscriber({ coffees: 3 })],
      [
        lot('lote-classico', 'CLASSICO', CLASSICO),
        lot('lote-equilibrado', 'EQUILIBRADO', EQUILIBRADO),
      ],
    );
    expect(result.allocations[0]).toMatchObject({
      items: [
        { lotId: 'lote-classico', reason: 'PERFIL' },
        { lotId: 'lote-equilibrado', reason: 'VIZINHO' },
        { lotId: 'lote-classico', reason: 'REPETIDO' },
      ],
      missing: 0,
      issue: null,
    });
  });
});

describe('alocação: exclusões', () => {
  it('um lote conta como excluído quando a nota do sabor chega ao corte', () => {
    const fruity = lot('f', 'FRUTADO', FRUTADO);
    expect(isLotExcluded(fruity, ['CITRICOS'])).toBe(true);
    expect(isLotExcluded(fruity, ['CHOCOLATE'])).toBe(false);
    expect(isLotExcluded(fruity, [])).toBe(false);
  });

  it('respeita a exclusão mesmo quando o lote excluído seria o mais próximo', () => {
    const result = allocateCycle(
      [subscriber({ profile: 'FRUTADO', vector: FRUTADO, exclusions: ['CITRICOS'], coffees: 2 })],
      cycle(),
    );
    expect(lotsOf(result, 'ana')).not.toContain('lote-frutado');
    expect(result.allocations[0]?.issue).toBeNull();
  });

  it('exclusão total: não envia nada e deixa a decisão para o admin', () => {
    const result = allocateCycle(
      [
        subscriber({
          coffees: 2,
          exclusions: ['CHOCOLATE', 'CARAMELO', 'FRUTAS_VERMELHAS', 'FLORAL'],
        }),
      ],
      cycle(),
    );
    expect(result.allocations[0]).toEqual({
      subscriberId: 'ana',
      items: [],
      missing: 2,
      issue: 'EXCLUSAO_TOTAL',
    });
    expect(Object.values(result.distribution).every((count) => count === 0)).toBe(true);
  });

  it('a exclusão total de uma pessoa não consome estoque das outras', () => {
    const result = allocateCycle(
      [
        subscriber({
          id: 'ana',
          exclusions: ['CHOCOLATE', 'CARAMELO', 'FRUTAS_VERMELHAS', 'FLORAL'],
        }),
        subscriber({ id: 'bia', priority: 2 }),
      ],
      cycle({ 'lote-classico': 1 }),
    );
    expect(lotsOf(result, 'bia')).toEqual(['lote-classico']);
  });
});

describe('alocação: perfil Explorador', () => {
  const explorer = (overrides: Partial<AllocationSubscriber> = {}): AllocationSubscriber =>
    // Gosto de Clássico, mas pediu para ser surpreendido.
    subscriber({ id: 'exp', profile: 'EXPLORADOR', vector: CLASSICO, ...overrides });

  it('recebe o lote Explorador do ciclo, mesmo havendo outro mais próximo do gosto dele', () => {
    expect(lotsOf(allocateCycle([explorer()], cycle()), 'exp')).toEqual(['lote-explorador']);
  });

  it('com dois cafés, o segundo é o mais próximo do gosto', () => {
    expect(lotsOf(allocateCycle([explorer({ coffees: 2 })], cycle()), 'exp')).toEqual([
      'lote-explorador',
      'lote-classico',
    ]);
  });

  it('não repete o que recebeu nos últimos ciclos enquanto houver novidade', () => {
    const result = allocateCycle(
      [explorer({ recentLotIds: ['lote-explorador', 'lote-classico'] })],
      cycle(),
    );
    expect(lotsOf(result, 'exp')).toEqual(['lote-equilibrado']);
  });

  it('se tudo já foi recebido, volta a valer o lote Explorador', () => {
    const all = cycle().map((l) => l.id);
    expect(lotsOf(allocateCycle([explorer({ recentLotIds: all })], cycle()), 'exp')).toEqual([
      'lote-explorador',
    ]);
  });

  it('as exclusões valem também para o Explorador', () => {
    const result = allocateCycle([explorer({ exclusions: ['FLORAL'] })], cycle());
    expect(lotsOf(result, 'exp')).toEqual(['lote-classico']);
  });

  it('lote Explorador esgotado: recebe o mais próximo, sem erro', () => {
    const result = allocateCycle([explorer()], cycle({ 'lote-explorador': 0 }));
    expect(result.allocations[0]).toMatchObject({
      items: [{ lotId: 'lote-classico' }],
      issue: null,
    });
  });

  it('quem não é Explorador ignora o histórico e segue recebendo o lote do perfil', () => {
    const result = allocateCycle([subscriber({ recentLotIds: ['lote-classico'] })], cycle());
    expect(lotsOf(result, 'ana')).toEqual(['lote-classico']);
  });
});

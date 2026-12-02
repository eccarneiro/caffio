import { z } from 'zod';
import { type PlanId, planIdSchema } from '../domain.js';
import {
  type Adventure,
  grindSchema,
  suggestGrind,
  suggestPlan,
  TASTE_QUIZ_VERSION,
  type TasteAnswers,
  tasteAnswersSchema,
} from './quiz.js';
import {
  clampScore,
  FLAVOR_FAMILIES,
  type FlavorFamily,
  tasteDistance,
  type TasteVector,
  tasteVectorSchema,
} from './vector.js';

/** Os quatro perfis de paladar. Cada ciclo mensal tem um lote pensado para cada um. */
export const tasteProfileKindSchema = z.enum(['CLASSICO', 'EQUILIBRADO', 'FRUTADO', 'EXPLORADOR']);
export type TasteProfileKind = z.infer<typeof tasteProfileKindSchema>;

/** Sabores "vizinhos": quem gosta de um costuma aceitar bem os outros do mesmo grupo. */
const FLAVOR_GROUPS: readonly (readonly FlavorFamily[])[] = [
  ['CHOCOLATE', 'CARAMELO', 'CASTANHAS'],
  ['FRUTAS_VERMELHAS', 'CITRICOS', 'FLORAL'],
];

const ACIDITY = { BAIXA: 2, MEDIA: 5, ALTA: 8 } as const;
const BODY = { LEVE: 2, MEDIO: 5, ENCORPADO: 8 } as const;

const FLAVOR_FAVORITE_ALONE = 9;
const FLAVOR_FAVORITE_SHARED = 8;
const FLAVOR_NEIGHBOR = 5;
const FLAVOR_OTHER = 2.5;

/** Traduz as respostas do questionário em um vetor sensorial de 0 a 10. */
export function vectorFromAnswers(answers: TasteAnswers): TasteVector {
  const chosen = new Set(answers.flavors);
  const likes = (family: FlavorFamily): boolean => chosen.has(family);
  const favorite = chosen.size === 1 ? FLAVOR_FAVORITE_ALONE : FLAVOR_FAVORITE_SHARED;

  const flavors = {} as Record<FlavorFamily, number>;
  for (const family of FLAVOR_FAMILIES) {
    const group = FLAVOR_GROUPS.find((members) => members.includes(family)) ?? [];
    flavors[family] = likes(family) ? favorite : group.some(likes) ? FLAVOR_NEIGHBOR : FLAVOR_OTHER;
  }

  let acidity: number = ACIDITY[answers.acidity];
  let body: number = BODY[answers.body];
  let sweetness = 5;

  // O leite apaga a acidez e pede um café com mais corpo para não sumir na xícara.
  const milk = answers.milk === 'COM_LEITE' ? 1 : answers.milk === 'AMBOS' ? 0.5 : 0;
  acidity -= milk;
  body += 1.5 * milk;

  // Os sabores escolhidos também dizem algo sobre acidez, corpo e doçura.
  if (likes('CITRICOS')) acidity += 1;
  if (likes('FRUTAS_VERMELHAS')) sweetness += 1;
  if (likes('CARAMELO')) sweetness += 2;
  if (likes('CHOCOLATE')) {
    sweetness += 1;
    body += 0.5;
  }
  if (likes('CASTANHAS')) body += 0.5;

  return {
    acidity: clampScore(acidity),
    body: clampScore(body),
    sweetness: clampScore(sweetness),
    flavors,
  };
}

/** Vetor de referência de cada perfil. O Explorador não tem: ele é definido pela vontade de variar. */
export const PROFILE_ARCHETYPES: Record<Exclude<TasteProfileKind, 'EXPLORADOR'>, TasteVector> = {
  CLASSICO: {
    acidity: 2,
    body: 8,
    sweetness: 6,
    flavors: {
      CHOCOLATE: 9,
      CARAMELO: 6,
      CASTANHAS: 8,
      FRUTAS_VERMELHAS: 2.5,
      CITRICOS: 2,
      FLORAL: 2,
    },
  },
  EQUILIBRADO: {
    acidity: 5,
    body: 5,
    sweetness: 7,
    flavors: {
      CHOCOLATE: 6,
      CARAMELO: 8,
      CASTANHAS: 5,
      FRUTAS_VERMELHAS: 5.5,
      CITRICOS: 4,
      FLORAL: 4,
    },
  },
  FRUTADO: {
    acidity: 8,
    body: 3,
    sweetness: 6,
    flavors: {
      CHOCOLATE: 2.5,
      CARAMELO: 4,
      CASTANHAS: 2,
      FRUTAS_VERMELHAS: 9,
      CITRICOS: 8,
      FLORAL: 7,
    },
  },
};

const CLASSIFIABLE = ['CLASSICO', 'EQUILIBRADO', 'FRUTADO'] as const;

/**
 * Perfil a partir do vetor e da vontade de variar. Quem pede surpresa é Explorador, seja qual
 * for o gosto; os demais ficam com o perfil de referência mais próximo (empate: o primeiro da lista).
 */
export function classifyProfile(vector: TasteVector, adventure: Adventure): TasteProfileKind {
  if (adventure === 'SURPRESA') return 'EXPLORADOR';
  let best: TasteProfileKind = CLASSIFIABLE[0];
  let bestDistance = Infinity;
  for (const kind of CLASSIFIABLE) {
    const distance = tasteDistance(vector, PROFILE_ARCHETYPES[kind]);
    if (distance < bestDistance) {
      best = kind;
      bestDistance = distance;
    }
  }
  return best;
}

/** Resultado do questionário. É este objeto que fica no navegador e, depois, vira `TasteProfile`. */
export const tasteResultSchema = z.object({
  version: z.literal(TASTE_QUIZ_VERSION),
  answers: tasteAnswersSchema,
  profile: tasteProfileKindSchema,
  vector: tasteVectorSchema,
  /** Sugestões calculadas; a pessoa pode trocar as duas na tela de resultado. */
  grind: grindSchema,
  plan: planIdSchema,
});
export type TasteResult = z.infer<typeof tasteResultSchema>;

export function buildTasteResult(answers: TasteAnswers): TasteResult {
  const vector = vectorFromAnswers(answers);
  return {
    version: TASTE_QUIZ_VERSION,
    answers,
    profile: classifyProfile(vector, answers.adventure),
    vector,
    grind: suggestGrind(answers.brewMethod),
    plan: suggestPlan(answers.cupsPerDay),
  };
}

/**
 * Quantos cafés (pacotes de 250 g) cada plano recebe por ciclo.
 * PROVISÓRIO para o MAX: o dono ainda não decidiu; 4 segue a conta de 1 kg em pacotes de 250 g.
 */
export const COFFEES_PER_PLAN: Record<PlanId, number> = { LITE: 1, PRO: 2, MAX: 4 };

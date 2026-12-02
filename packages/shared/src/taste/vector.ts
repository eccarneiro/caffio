import { z } from 'zod';

/** Famílias de sabor usadas no questionário, no perfil do assinante e na ficha de cada lote. */
export const flavorFamilySchema = z.enum([
  'CHOCOLATE',
  'CARAMELO',
  'CASTANHAS',
  'FRUTAS_VERMELHAS',
  'CITRICOS',
  'FLORAL',
]);
export type FlavorFamily = z.infer<typeof flavorFamilySchema>;
export const FLAVOR_FAMILIES = flavorFamilySchema.options;

/** Nota sensorial de 0 a 10. */
export const sensoryScoreSchema = z.number().min(0).max(10);

/**
 * Vetor sensorial. O perfil de um assinante e a ficha de um lote usam o mesmo formato,
 * e é por isso que dá para medir a distância entre os dois.
 */
export const tasteVectorSchema = z.object({
  acidity: sensoryScoreSchema,
  body: sensoryScoreSchema,
  sweetness: sensoryScoreSchema,
  flavors: z.record(flavorFamilySchema, sensoryScoreSchema),
});
export type TasteVector = z.infer<typeof tasteVectorSchema>;

/**
 * Peso de cada dimensão na distância. Acidez e corpo pesam mais porque são o que a pessoa
 * mais estranha quando vem errado: quem pediu achocolatado sente na hora um café cítrico.
 */
const WEIGHTS = { acidity: 1.5, body: 1.2, sweetness: 0.8, flavor: 1 } as const;

const MAX_DISTANCE = Math.sqrt(
  100 *
    (WEIGHTS.acidity + WEIGHTS.body + WEIGHTS.sweetness + WEIGHTS.flavor * FLAVOR_FAMILIES.length),
);

/** Mantém a nota entre 0 e 10, com uma casa decimal. */
export function clampScore(value: number): number {
  return Math.round(Math.min(10, Math.max(0, value)) * 10) / 10;
}

/** Distância euclidiana ponderada entre dois vetores. Zero é idêntico; menor é mais parecido. */
export function tasteDistance(a: TasteVector, b: TasteVector): number {
  let sum =
    WEIGHTS.acidity * (a.acidity - b.acidity) ** 2 +
    WEIGHTS.body * (a.body - b.body) ** 2 +
    WEIGHTS.sweetness * (a.sweetness - b.sweetness) ** 2;
  for (const family of FLAVOR_FAMILIES) {
    sum += WEIGHTS.flavor * (a.flavors[family] - b.flavors[family]) ** 2;
  }
  return Math.sqrt(sum);
}

/** A mesma distância como compatibilidade de 0 a 100, para mostrar na interface. */
export function tasteMatch(a: TasteVector, b: TasteVector): number {
  return Math.round(100 * (1 - tasteDistance(a, b) / MAX_DISTANCE));
}

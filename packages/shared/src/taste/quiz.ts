import { z } from 'zod';
import { type PlanId } from '../domain.js';
import { flavorFamilySchema } from './vector.js';

/**
 * Versão do questionário. Suba quando uma pergunta ou opção mudar de sentido:
 * respostas guardadas com outra versão são descartadas em vez de reinterpretadas.
 */
export const TASTE_QUIZ_VERSION = 1;

/** Como a pessoa prepara o café. Serve só para sugerir a moagem. */
export const brewMethodSchema = z.enum([
  'COADO',
  'PRENSA',
  'ESPRESSO',
  'MOKA',
  'AEROPRESS',
  'MOEDOR_PROPRIO',
]);
export type BrewMethod = z.infer<typeof brewMethodSchema>;

export const grindSchema = z.enum(['GRAOS', 'GROSSA', 'MEDIA', 'MEDIA_FINA', 'FINA']);
export type Grind = z.infer<typeof grindSchema>;

export const milkPreferenceSchema = z.enum(['PURO', 'COM_LEITE', 'AMBOS']);
export type MilkPreference = z.infer<typeof milkPreferenceSchema>;

export const acidityPreferenceSchema = z.enum(['BAIXA', 'MEDIA', 'ALTA']);
export type AcidityPreference = z.infer<typeof acidityPreferenceSchema>;

export const bodyPreferenceSchema = z.enum(['LEVE', 'MEDIO', 'ENCORPADO']);
export type BodyPreference = z.infer<typeof bodyPreferenceSchema>;

/** Quanto a pessoa quer variar: sempre o mesmo estilo, variar um pouco ou ser surpreendida. */
export const adventureSchema = z.enum(['FIEL', 'VARIAR', 'SURPRESA']);
export type Adventure = z.infer<typeof adventureSchema>;

export const cupsPerDaySchema = z.enum(['ATE_1', 'DUAS', 'TRES_OU_MAIS']);
export type CupsPerDay = z.infer<typeof cupsPerDaySchema>;

export const MAX_FAVORITE_FLAVORS = 2;

export const tasteAnswersSchema = z.object({
  brewMethod: brewMethodSchema,
  milk: milkPreferenceSchema,
  flavors: z
    .array(flavorFamilySchema)
    .min(1, 'Escolha pelo menos um sabor.')
    .max(MAX_FAVORITE_FLAVORS, `Escolha até ${String(MAX_FAVORITE_FLAVORS)} sabores.`)
    .refine((list) => new Set(list).size === list.length, 'Sabor repetido.'),
  acidity: acidityPreferenceSchema,
  body: bodyPreferenceSchema,
  adventure: adventureSchema,
  cupsPerDay: cupsPerDaySchema,
});
export type TasteAnswers = z.infer<typeof tasteAnswersSchema>;

const GRIND_FOR_METHOD: Record<BrewMethod, Grind> = {
  COADO: 'MEDIA',
  PRENSA: 'GROSSA',
  ESPRESSO: 'FINA',
  MOKA: 'MEDIA_FINA',
  AEROPRESS: 'MEDIA_FINA',
  MOEDOR_PROPRIO: 'GRAOS',
};

export function suggestGrind(method: BrewMethod): Grind {
  return GRIND_FOR_METHOD[method];
}

/**
 * Plano sugerido pelo consumo. A conta: uma xícara leva cerca de 10 g de café, então
 * 250 g rendem perto de 25 xícaras, 500 g perto de 50 e 1 kg perto de 100 por mês.
 */
const PLAN_FOR_CUPS: Record<CupsPerDay, PlanId> = {
  ATE_1: 'LITE',
  DUAS: 'PRO',
  TRES_OU_MAIS: 'MAX',
};

export function suggestPlan(cups: CupsPerDay): PlanId {
  return PLAN_FOR_CUPS[cups];
}

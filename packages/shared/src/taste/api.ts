import { z } from 'zod';
import { planIdSchema } from '../domain.js';
import { tasteProfileKindSchema } from './profile.js';
import { grindSchema, TASTE_QUIZ_VERSION, tasteAnswersSchema } from './quiz.js';
import { FLAVOR_FAMILIES, flavorFamilySchema, tasteVectorSchema } from './vector.js';

/**
 * O que o cliente envia para gravar o perfil: só as respostas e as duas escolhas editáveis.
 * Perfil e vetor nunca vêm do cliente; a API recalcula com `buildTasteResult`.
 */
export const tasteProfileInputSchema = z.object({
  version: z.literal(TASTE_QUIZ_VERSION, 'O questionário mudou. Responda de novo.'),
  answers: tasteAnswersSchema,
  /** Ausentes, valem as sugestões calculadas a partir das respostas. */
  grind: grindSchema.optional(),
  plan: planIdSchema.optional(),
});
export type TasteProfileInput = z.infer<typeof tasteProfileInputSchema>;

export const savedTasteProfileSchema = z.object({
  /** Cresce a cada alteração; o histórico de revisões fica guardado. */
  revision: z.number().int().positive(),
  profile: tasteProfileKindSchema,
  vector: tasteVectorSchema,
  answers: tasteAnswersSchema,
  grind: grindSchema,
  plan: planIdSchema,
  updatedAt: z.iso.datetime(),
});
export type SavedTasteProfile = z.infer<typeof savedTasteProfileSchema>;

const exclusionsSchema = z
  .array(flavorFamilySchema)
  .max(FLAVOR_FAMILIES.length)
  .refine((list) => new Set(list).size === list.length, 'Sabor repetido.');

export const tasteProfileResponseSchema = z.object({
  /** `null` para quem ainda não respondeu o questionário. */
  profile: savedTasteProfileSchema.nullable(),
  /** Sabores que a pessoa pediu para nunca receber. */
  exclusions: exclusionsSchema,
});
export type TasteProfileResponse = z.infer<typeof tasteProfileResponseSchema>;

export const tasteExclusionsRequestSchema = z.object({ exclusions: exclusionsSchema });
export type TasteExclusionsRequest = z.infer<typeof tasteExclusionsRequestSchema>;

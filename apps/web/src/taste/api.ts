import {
  type FlavorFamily,
  savedTasteProfileSchema,
  TASTE_QUIZ_VERSION,
  tasteExclusionsRequestSchema,
  type TasteProfileInput,
  type TasteProfileResponse,
  tasteProfileResponseSchema,
  type TasteResult,
} from '@caffio/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { api } from '../lib/api';
import { clearTasteResult, loadTasteResult } from './storage';

export const tasteProfileKey = ['taste-profile'] as const;

/** Perfil de paladar e exclusões de quem está logado. */
export function useTasteProfile() {
  return useQuery({
    queryKey: tasteProfileKey,
    queryFn: ({ signal }) => api.get('/taste-profile', tasteProfileResponseSchema, signal),
  });
}

/** O que vai para a API a partir de um resultado guardado no navegador. */
export function toTasteInput(result: TasteResult): TasteProfileInput {
  return {
    version: result.version,
    answers: result.answers,
    grind: result.grind,
    plan: result.plan,
  };
}

export function useSaveTasteProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Omit<TasteProfileInput, 'version'>) =>
      api.put('/taste-profile', { version: TASTE_QUIZ_VERSION, ...input }, savedTasteProfileSchema),
    onSuccess: (profile) => {
      queryClient.setQueryData<TasteProfileResponse>(tasteProfileKey, (current) => ({
        profile,
        exclusions: current?.exclusions ?? [],
      }));
    },
  });
}

export function useSaveTasteExclusions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (exclusions: readonly FlavorFamily[]) =>
      api.put('/taste-profile/exclusions', { exclusions }, tasteExclusionsRequestSchema),
    onSuccess: ({ exclusions }) => {
      queryClient.setQueryData<TasteProfileResponse>(tasteProfileKey, (current) => ({
        profile: current?.profile ?? null,
        exclusions,
      }));
    },
  });
}

/**
 * Leva para a conta o questionário respondido antes do login. Roda nas áreas logadas:
 * - a conta ainda não tem perfil: grava o que está no navegador;
 * - a conta já tem perfil (veio no cadastro ou foi respondido antes): o da conta vale.
 * Nos dois casos o navegador é limpo depois, para o resultado não vazar para a próxima
 * pessoa que usar o mesmo computador.
 */
export function useTasteSync(): void {
  const { data } = useTasteProfile();
  const { mutate } = useSaveTasteProfile();
  const done = useRef(false);

  useEffect(() => {
    if (data === undefined || done.current) return;
    done.current = true;
    const local = loadTasteResult();
    if (!local) return;
    if (data.profile) clearTasteResult();
    else mutate(toTasteInput(local), { onSuccess: clearTasteResult });
  }, [data, mutate]);
}

import {
  homeRouteFor,
  type SessionResponse,
  sessionResponseSchema,
  webRoutes,
} from '@caffio/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api, isApiError } from '../lib/api';
import { safeInternalPath } from '../lib/navigation';
import { sessionKey } from '../lib/query-client';

async function fetchSession(signal: AbortSignal): Promise<SessionResponse | null> {
  try {
    return await api.get('/auth/me', sessionResponseSchema, signal);
  } catch (error) {
    if (isApiError(error, 'UNAUTHENTICATED')) return null;
    throw error;
  }
}

/** Sessão atual: `null` quando ninguém está logado, `undefined` enquanto carrega. */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => fetchSession(signal),
    staleTime: 60_000,
  });
}

/** Para onde a pessoa vai depois de autenticar: 2FA pendente vem antes de qualquer destino. */
export function routeAfterAuth(session: SessionResponse, from: string | null): string {
  if (session.mfa === 'REQUIRED') return webRoutes.twoFactor;
  if (session.mfa === 'SETUP_REQUIRED') return webRoutes.twoFactorSetup;
  return from ?? homeRouteFor(session.user.role);
}

/** Página protegida que a pessoa tentou abrir antes de ser mandada para o login. */
export function useFrom(): string | null {
  const state = useLocation().state as { from?: unknown } | null;
  return safeInternalPath(state?.from);
}

/** Grava a sessão recém-criada e segue para a próxima tela. */
export function useEnterSession(): (session: SessionResponse) => void {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const from = useFrom();
  return useCallback(
    (session) => {
      queryClient.setQueryData(sessionKey, session);
      void navigate(routeAfterAuth(session, from), { replace: true, state: { from } });
    },
    [queryClient, navigate, from],
  );
}

export function useLogout(everywhere = false) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => api.post(everywhere ? '/auth/logout-all' : '/auth/logout'),
    onSettled: () => {
      // Mesmo que a chamada falhe, a tela não pode continuar mostrando dados da conta.
      queryClient.setQueryData(sessionKey, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
      void navigate(webRoutes.login, { replace: true });
    },
  });
}

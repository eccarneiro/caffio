import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isApiError } from './api';

export const sessionKey = ['session'] as const;

export function createQueryClient(): QueryClient {
  // Qualquer chamada pode descobrir que a sessão acabou ou que o 2FA voltou a ser exigido.
  // Atualizar a sessão aqui faz os guards de rota reagirem sem cada tela tratar isso.
  const onError = (error: unknown): void => {
    if (isApiError(error, 'UNAUTHENTICATED')) client.setQueryData(sessionKey, null);
    if (isApiError(error, 'MFA_REQUIRED')) void client.invalidateQueries({ queryKey: sessionKey });
  };

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Só vale repetir quando a falha é de rede; erro da API se repetiria igual.
        retry: (failures, error) => isApiError(error, 'NETWORK_ERROR') && failures < 2,
      },
      mutations: { retry: false },
    },
  });
  return client;
}

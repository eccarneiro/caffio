import type { SessionResponse } from '@caffio/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import { StrictMode } from 'react';
import { createMemoryRouter, type RouteObject, RouterProvider } from 'react-router';
import { vi } from 'vite-plus/test';
import { createQueryClient } from '../lib/query-client';

interface FakeResponse {
  status: number;
  body?: unknown;
}

type Handler = (request: { body: unknown; headers: Headers }) => FakeResponse;

export interface FakeApi {
  /** Chamadas recebidas, na ordem, como `POST /api/auth/login`. */
  calls: string[];
  /** Corpo e cabeçalhos da última chamada de cada rota. */
  last: Map<string, { body: unknown; headers: Headers }>;
}

/** Substitui o `fetch` por uma API falsa. Rota sem handler responde 404 no formato de erro. */
export function fakeApi(handlers: Record<string, Handler | FakeResponse>): FakeApi {
  const state: FakeApi = { calls: [], last: new Map() };

  vi.stubGlobal('fetch', (input: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${input}`;
    const request = {
      body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      headers: new Headers(init.headers),
    };
    state.calls.push(key);
    state.last.set(key, request);

    const handler = handlers[key];
    const result: FakeResponse =
      handler === undefined
        ? { status: 404, body: apiError('NOT_FOUND', `Sem handler para ${key}`) }
        : typeof handler === 'function'
          ? handler(request)
          : handler;
    return Promise.resolve(
      new Response(result.body === undefined ? null : JSON.stringify(result.body), {
        status: result.status,
        headers: { 'content-type': 'application/json' },
      }),
    );
  });
  return state;
}

export function apiError(code: string, message: string, details?: unknown): unknown {
  return { error: { code, message, details, requestId: 'req-teste' } };
}

export const CSRF = { status: 200, body: { csrfToken: 'csrf-teste' } } as const;
export const NO_SESSION = { status: 401, body: apiError('UNAUTHENTICATED', 'Faça login.') };

export function session(overrides: {
  role?: SessionResponse['user']['role'];
  mfa?: SessionResponse['mfa'];
  twoFactorEnabled?: boolean;
}): SessionResponse {
  return {
    user: {
      id: '019b0000-0000-7000-8000-000000000001',
      email: 'dev@caffio.dev',
      role: overrides.role ?? 'CLIENTE',
      emailVerified: true,
      twoFactorEnabled: overrides.twoFactorEnabled ?? false,
    },
    mfa: overrides.mfa ?? 'OK',
  };
}

/** Renderiza rotas com o roteador em memória e um QueryClient novo. */
export function renderRoutes(
  routes: RouteObject[],
  initialEntry: string | { pathname: string; state?: unknown; hash?: string },
): RenderResult & { router: ReturnType<typeof createMemoryRouter> } {
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] });
  const view = render(
    // Modo estrito como em produção: efeitos rodam duas vezes e pegam chamadas duplicadas.
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
  return { ...view, router };
}

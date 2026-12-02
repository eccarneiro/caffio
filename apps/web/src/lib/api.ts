import {
  type ApiErrorCode,
  type ApiErrorDetail,
  apiErrorResponseSchema,
  CSRF_HEADER,
  csrfResponseSchema,
} from '@caffio/shared';
import type { z } from 'zod';

/** Falhas que não vêm da API: sem rede, ou uma resposta fora do contrato. */
export type ClientErrorCode = ApiErrorCode | 'NETWORK_ERROR' | 'INVALID_RESPONSE';

const FALLBACK_MESSAGES: Partial<Record<ClientErrorCode, string>> = {
  NETWORK_ERROR: 'Não foi possível falar com o servidor. Confira a conexão e tente de novo.',
  INVALID_RESPONSE: 'O servidor respondeu de um jeito inesperado. Tente de novo em instantes.',
};

export class ApiError extends Error {
  readonly code: ClientErrorCode;
  readonly status: number;
  readonly details: readonly ApiErrorDetail[];
  readonly requestId: string | undefined;

  constructor(
    code: ClientErrorCode,
    status: number,
    message?: string,
    details: readonly ApiErrorDetail[] = [],
    requestId?: string,
  ) {
    super(message ?? FALLBACK_MESSAGES[code] ?? 'Algo deu errado. Tente de novo.');
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.requestId = requestId;
  }
}

export function isApiError(error: unknown, code?: ClientErrorCode): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

/** Mensagem segura para mostrar na tela, venha o erro de onde vier. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Algo deu errado. Tente de novo.';
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions<S extends z.ZodType | undefined> {
  body?: unknown;
  /** Schema da resposta. Sem ele, a resposta é ignorada (rotas 204). */
  schema?: S;
  signal?: AbortSignal;
}

type Result<S> = S extends z.ZodType ? z.infer<S> : undefined;

// O token CSRF vive só na memória da aba; a API confere o valor contra o cookie par dele.
let csrfToken: Promise<string> | null = null;

async function send(method: Method, path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`/api${path}`, { ...init, method, credentials: 'same-origin' });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new ApiError('NETWORK_ERROR', 0);
  }
}

async function toError(res: Response): Promise<ApiError> {
  const parsed = apiErrorResponseSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) return new ApiError('INVALID_RESPONSE', res.status);
  const { code, message, details, requestId } = parsed.data.error;
  return new ApiError(code, res.status, message, details, requestId);
}

async function fetchCsrfToken(): Promise<string> {
  const res = await send('GET', '/auth/csrf', {});
  if (!res.ok) throw await toError(res);
  const parsed = csrfResponseSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new ApiError('INVALID_RESPONSE', res.status);
  return parsed.data.csrfToken;
}

function getCsrfToken(): Promise<string> {
  csrfToken ??= fetchCsrfToken().catch((error: unknown) => {
    csrfToken = null;
    throw error;
  });
  return csrfToken;
}

/** Só para testes: esquece o token CSRF guardado. */
export function resetCsrfToken(): void {
  csrfToken = null;
}

async function request<S extends z.ZodType | undefined = undefined>(
  method: Method,
  path: string,
  options: RequestOptions<S> = {},
): Promise<Result<S>> {
  const mutation = method !== 'GET';

  const attempt = async (): Promise<Response> => {
    const headers: Record<string, string> = { accept: 'application/json' };
    if (options.body !== undefined) headers['content-type'] = 'application/json';
    if (mutation) headers[CSRF_HEADER] = await getCsrfToken();
    const init: RequestInit = { headers };
    if (options.body !== undefined) init.body = JSON.stringify(options.body);
    if (options.signal) init.signal = options.signal;
    return send(method, path, init);
  };

  let res = await attempt();
  if (!res.ok) {
    let error = await toError(res);
    // O cookie CSRF pode ter expirado ou sido trocado em outra aba: busca outro e repete uma vez.
    if (mutation && error.code === 'CSRF_INVALID') {
      csrfToken = null;
      res = await attempt();
      if (res.ok) return parse(res, options.schema as S);
      error = await toError(res);
    }
    throw error;
  }
  return parse(res, options.schema as S);
}

async function parse<S extends z.ZodType | undefined>(
  res: Response,
  schema: S,
): Promise<Result<S>> {
  if (!schema) return undefined as Result<S>;
  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new ApiError('INVALID_RESPONSE', res.status);
  return parsed.data as Result<S>;
}

export const api = {
  get: <S extends z.ZodType>(path: string, schema: S, signal?: AbortSignal) =>
    request('GET', path, signal ? { schema, signal } : { schema }),
  post: <S extends z.ZodType | undefined = undefined>(path: string, body?: unknown, schema?: S) =>
    request<S>('POST', path, { body, schema } as RequestOptions<S>),
  put: <S extends z.ZodType | undefined = undefined>(path: string, body?: unknown, schema?: S) =>
    request<S>('PUT', path, { body, schema } as RequestOptions<S>),
};

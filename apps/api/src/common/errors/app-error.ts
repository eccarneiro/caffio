import type { ApiErrorCode, ApiErrorDetail } from '@caffio/shared';

/**
 * Erro de negócio previsto. Lance este tipo quando a mensagem pode ir para o cliente.
 * Qualquer outro erro vira 500 genérico, sem vazar detalhes.
 */
export class AppError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status: number,
    message: string,
    readonly details?: ApiErrorDetail[],
    /** Cabeçalhos extras da resposta, como `Retry-After`. */
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

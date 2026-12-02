import { z } from 'zod';

/** Códigos estáveis de erro da API. O front decide o que mostrar a partir deles, não da mensagem. */
export const apiErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  /** E-mail e senha corretos, mas o e-mail ainda não foi confirmado. */
  'EMAIL_NOT_VERIFIED',
  /** Link de e-mail inválido, expirado ou já usado. */
  'TOKEN_INVALID',
  'FORBIDDEN',
  /** Token CSRF ausente ou diferente: busque um novo em /api/auth/csrf e repita. */
  'CSRF_INVALID',
  /** A sessão existe, mas falta concluir ou configurar o segundo fator. */
  'MFA_REQUIRED',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'HTTP_ERROR',
  'INTERNAL_ERROR',
]);
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

export const apiErrorDetailSchema = z.object({
  /** Caminho do campo, como `endereco.cep`. Vazio quando o erro é do corpo inteiro. */
  path: z.string(),
  message: z.string(),
});
export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;

/** Formato único de erro devolvido pela API em qualquer status 4xx ou 5xx. */
export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    message: z.string(),
    details: z.array(apiErrorDetailSchema).optional(),
    requestId: z.string().optional(),
  }),
});
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

import { AppError } from './app-error.js';

/** Erros de negócio recorrentes, com mensagens prontas para o cliente. */
export const Errors = {
  unauthenticated: () => new AppError('UNAUTHENTICATED', 401, 'Faça login para continuar.'),
  invalidCredentials: () => new AppError('UNAUTHENTICATED', 401, 'E-mail ou senha incorretos.'),
  emailNotVerified: () =>
    new AppError(
      'EMAIL_NOT_VERIFIED',
      403,
      'Confirme seu e-mail para entrar. Acabamos de reenviar o link de confirmação.',
    ),
  tokenInvalid: () =>
    new AppError(
      'TOKEN_INVALID',
      400,
      'Este link é inválido, expirou ou já foi usado. Peça um novo.',
    ),
  forbidden: () => new AppError('FORBIDDEN', 403, 'Você não tem permissão para fazer isso.'),
  csrf: () =>
    new AppError('CSRF_INVALID', 403, 'Sua sessão de segurança expirou. Recarregue a página.'),
  mfaRequired: () =>
    new AppError('MFA_REQUIRED', 403, 'Conclua a verificação em duas etapas para continuar.'),
  invalidTwoFactorCode: () =>
    new AppError('VALIDATION_ERROR', 400, 'Código incorreto ou expirado.'),
  rateLimited: (retryAfterSeconds: number) =>
    new AppError(
      'RATE_LIMITED',
      429,
      'Muitas tentativas. Aguarde um pouco e tente de novo.',
      undefined,
      { 'Retry-After': String(Math.max(1, retryAfterSeconds)) },
    ),
};

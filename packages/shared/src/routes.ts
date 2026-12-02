import type { Role } from './domain.js';

/**
 * Rotas do app web. Ficam aqui para a API (que monta os links dos e-mails) e o front
 * (que atende as rotas) nunca divergirem. Nos links de e-mail o token vai no fragmento
 * (`#token=`), que o navegador não envia ao servidor nem em cabeçalhos Referer.
 */
export const webRoutes = {
  login: '/entrar',
  signup: '/criar-conta',
  forgotPassword: '/esqueci-a-senha',
  verifyEmail: '/auth/confirmar-email',
  magicLink: '/auth/link',
  resetPassword: '/auth/redefinir-senha',
  twoFactor: '/auth/2fa',
  twoFactorSetup: '/auth/2fa/configurar',
  account: '/conta',
  accountSecurity: '/conta/seguranca',
  accountTaste: '/conta/paladar',
  accountTasteQuiz: '/conta/paladar/questionario',
  admin: '/admin',
  /** Questionário de paladar: público, sem login, e aberto também pela landing. */
  tasteQuiz: '/descubra-seu-cafe',
  tasteResult: '/descubra-seu-cafe/resultado',
} as const;

/** Página inicial de cada papel depois do login. */
export function homeRouteFor(role: Role): string {
  return role === 'CLIENTE' ? webRoutes.account : webRoutes.admin;
}

export function tokenLink(origin: string, path: string, token: string): string {
  return `${origin}${path}#token=${token}`;
}

/** Lê o token do fragmento de uma URL montada por `tokenLink`. */
export function tokenFromHash(hash: string): string | null {
  return /^#?token=([\w-]+)$/.exec(hash)?.[1] ?? null;
}

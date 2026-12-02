/**
 * Rotas do app web que aparecem em links de e-mail. Ficam aqui para a API (que monta o link)
 * e o front (que atende a rota) nunca divergirem. O token vai no fragmento (`#token=`),
 * que o navegador não envia ao servidor nem em cabeçalhos Referer.
 */
export const webRoutes = {
  login: '/entrar',
  forgotPassword: '/esqueci-a-senha',
  verifyEmail: '/auth/confirmar-email',
  magicLink: '/auth/link',
  resetPassword: '/auth/redefinir-senha',
} as const;

export function tokenLink(origin: string, path: string, token: string): string {
  return `${origin}${path}#token=${token}`;
}

/** Lê o token do fragmento de uma URL montada por `tokenLink`. */
export function tokenFromHash(hash: string): string | null {
  return /^#?token=([\w-]+)$/.exec(hash)?.[1] ?? null;
}

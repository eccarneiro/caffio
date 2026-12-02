/**
 * Aceita só caminhos internos como destino pós-login. Qualquer coisa que possa levar a
 * outro site (`//evil.com`, `https://...`, `/\evil.com`) é descartada.
 */
export function safeInternalPath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  return value;
}

/**
 * Mascaramento de dados pessoais e segredos nos logs (LGPD).
 *
 * Duas camadas:
 * 1. por chave: campos com nome sensível (`email`, `cpf`, `password`...) são mascarados
 *    em até quatro níveis de profundidade do objeto logado;
 * 2. por conteúdo: e-mails e CPFs formatados que apareçam em qualquer texto (mensagens de
 *    erro, stack traces) são mascarados na linha final, antes de ela ser escrita.
 */

const REDACTED = '[REDACTED]';

/** Campos removidos por inteiro. */
const SECRET_KEYS = [
  'password',
  'senha',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'totpSecret',
  'authorization',
  'cookie',
  'set-cookie',
  'cardNumber',
  'cvv',
] as const;

/** Campos que continuam úteis para depuração se mascarados parcialmente. */
const PII_MASKERS: Record<string, (value: string) => string> = {
  email: maskEmail,
  cpf: maskCpf,
  phone: maskPhone,
  telefone: maskPhone,
};

const MAX_DEPTH = 4;

export function maskEmail(value: string): string {
  const at = value.lastIndexOf('@');
  if (at <= 0) return REDACTED;
  return `${value.slice(0, 1)}***${value.slice(at)}`;
}

/** Mantém só os dois últimos dígitos: `***.***.***-09`. */
export function maskCpf(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11) return REDACTED;
  return `***.***.***-${digits.slice(-2)}`;
}

/** Mantém só os quatro últimos dígitos. */
export function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 8) return REDACTED;
  return `***${digits.slice(-4)}`;
}

const EMAIL_IN_TEXT = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const CPF_IN_TEXT = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g;

/** Mascara e-mails e CPFs formatados dentro de um texto livre. */
export function scrubText(text: string): string {
  return text.replace(EMAIL_IN_TEXT, maskEmail).replace(CPF_IN_TEXT, maskCpf);
}

function pathsFor(key: string): string[] {
  const segment = /^[A-Za-z_$][\w$]*$/.test(key) ? key : `["${key}"]`;
  const paths: string[] = [];
  for (let depth = 0; depth < MAX_DEPTH; depth += 1) {
    const prefix = '*.'.repeat(depth);
    paths.push(segment.startsWith('[') ? `${prefix.slice(0, -1)}${segment}` : prefix + segment);
  }
  // No nível 0 um caminho entre colchetes não leva ponto antes.
  return paths.filter((p) => p !== '');
}

export const redactPaths: string[] = [...SECRET_KEYS, ...Object.keys(PII_MASKERS)].flatMap(
  pathsFor,
);

export function censor(value: unknown, path: string[]): unknown {
  const key = path.at(-1);
  const masker = key === undefined ? undefined : PII_MASKERS[key];
  if (masker && typeof value === 'string') return masker(value);
  return REDACTED;
}

/** Opções de mascaramento para passar ao pino. */
export const redactionOptions = {
  redact: { paths: redactPaths, censor },
  hooks: { streamWrite: scrubText },
};

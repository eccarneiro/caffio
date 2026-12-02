import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025';

export const PASSWORD = 'uma senha de teste bem longa';

/** E-mail novo a cada execução, para os testes poderem rodar várias vezes na mesma base. */
export function freshEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@e2e.caffio.dev`;
}

interface MailpitSummary {
  ID: string;
  Subject: string;
}

/** Espera o e-mail chegar no Mailpit e devolve o caminho (com o token) do link que ele traz. */
export async function linkFromEmail(to: string, path: string): Promise<string> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const search = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const { messages } = (await search.json()) as { messages: MailpitSummary[] };
    for (const summary of messages) {
      const message = await fetch(`${MAILPIT}/api/v1/message/${summary.ID}`);
      const { Text } = (await message.json()) as { Text: string };
      const match = new RegExp(`https?://[^\\s]+(${path}#token=[\\w-]+)`).exec(Text);
      if (match?.[1]) return match[1];
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Nenhum e-mail com link para ${path} chegou para ${to}`);
}

/** Cadastra pela interface e confirma o e-mail, terminando logado na conta. */
export async function signUpAndConfirm(page: Page, email: string): Promise<void> {
  await page.goto('/criar-conta');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { name: /falta só um clique/i })).toBeVisible();

  await page.goto(await linkFromEmail(email, '/auth/confirmar-email'));
  await expect(page.getByRole('heading', { name: /sua conta/i })).toBeVisible();
}

export async function logIn(page: Page, email: string): Promise<void> {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

/** Promove a conta pelo mesmo comando usado em produção (não existe rota para isso). */
export function setRole(email: string, role: 'OPERADOR' | 'ADMIN'): void {
  execFileSync(
    'docker',
    ['compose', 'exec', '-T', 'api', 'node', 'dist/cli/set-role.js', email, role],
    { stdio: 'pipe' },
  );
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Código TOTP (RFC 6238, SHA-1, 6 dígitos, 30s) para o segredo em base32 mostrado na tela. */
export function totp(secret: string, at = Date.now()): string {
  let bits = '';
  for (const char of secret.replace(/=+$/, '').toUpperCase()) {
    bits += BASE32.indexOf(char).toString(2).padStart(5, '0');
  }
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = (hmac.at(-1) ?? 0) & 0xf;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
}

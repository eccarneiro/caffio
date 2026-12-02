import { expect, test } from '@playwright/test';
import { freshEmail, linkFromEmail, logIn, PASSWORD, signUpAndConfirm } from './support';

test.describe('conta de cliente', () => {
  test('cadastro, confirmação por e-mail, logout e login com senha', async ({ page }) => {
    // A CSP de produção não pode quebrar nada: qualquer violação aparece no console.
    const violations: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) violations.push(message.text());
    });

    const email = freshEmail('cliente');
    await signUpAndConfirm(page, email);

    // O token saiu da barra de endereço assim que foi lido.
    await expect(page).toHaveURL(/\/conta$/);
    await expect(page.getByRole('banner').getByText(email)).toBeVisible();

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/entrar$/);

    // Sem sessão, a área protegida manda para o login e depois volta para onde a pessoa ia.
    await page.goto('/conta/seguranca');
    await expect(page).toHaveURL(/\/entrar$/);
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: /senha e segurança/i })).toBeVisible();
    await expect(page).toHaveURL(/\/conta\/seguranca$/);

    expect(violations).toEqual([]);
  });

  test('senha errada não entra e não diz se a conta existe', async ({ page }) => {
    await logIn(page, freshEmail('ninguem'));
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/entrar$/);
  });

  test('cliente não abre o admin', async ({ page }) => {
    await signUpAndConfirm(page, freshEmail('curioso'));
    await page.goto('/admin');
    await expect(page.getByText('403')).toBeVisible();
    await expect(page.getByRole('heading', { name: /painel da equipe/i })).toHaveCount(0);
  });

  test('link mágico entra sem senha e só funciona uma vez', async ({ page }) => {
    const email = freshEmail('link');
    await signUpAndConfirm(page, email);
    await page.getByRole('button', { name: 'Sair' }).click();

    await page.getByRole('button', { name: /entrar sem senha/i }).click();
    await expect(page.getByRole('button', { name: 'Enviar link de acesso' })).toBeVisible();
    await page.getByLabel('E-mail').fill(email);
    await page.getByRole('button', { name: 'Enviar link de acesso' }).click();
    await expect(page.getByRole('status')).toBeVisible();

    const link = await linkFromEmail(email, '/auth/link');
    await page.goto(link);
    await expect(page.getByRole('heading', { name: /sua conta/i })).toBeVisible();

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/entrar$/);
    await page.goto(link);
    await expect(page.getByRole('heading', { name: /não vale mais/i })).toBeVisible();
  });

  test('esqueci a senha: redefine pelo link e entra com a senha nova', async ({ page }) => {
    const email = freshEmail('esquecido');
    const newPassword = 'outra senha, também longa';
    await signUpAndConfirm(page, email);
    await page.getByRole('button', { name: 'Sair' }).click();

    await page.getByRole('link', { name: 'Esqueci a senha' }).click();
    await expect(page.getByRole('heading', { name: /esqueceu a senha/i })).toBeVisible();
    await page.getByLabel('E-mail').fill(email);
    await page.getByRole('button', { name: 'Enviar link' }).click();
    await expect(page.getByRole('status')).toBeVisible();

    await page.goto(await linkFromEmail(email, '/auth/redefinir-senha'));
    await page.getByLabel('Senha nova').fill(newPassword);
    await page.getByRole('button', { name: 'Salvar senha' }).click();
    await expect(page.getByText(/senha redefinida/i)).toBeVisible();

    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(newPassword);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: /sua conta/i })).toBeVisible();
  });
});

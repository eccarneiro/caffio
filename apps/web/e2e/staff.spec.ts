import { expect, test } from '@playwright/test';
import { freshEmail, logIn, setRole, signUpAndConfirm, totp } from './support';

test('equipe: 2FA obrigatório no primeiro login e exigido nos seguintes', async ({ page }) => {
  const email = freshEmail('operador');
  await signUpAndConfirm(page, email);
  await page.getByRole('button', { name: 'Sair' }).click();
  setRole(email, 'OPERADOR');

  // Primeiro login como equipe: nada abre antes de configurar o 2FA.
  await logIn(page, email);
  await expect(page).toHaveURL(/\/auth\/2fa\/configurar$/);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/auth\/2fa\/configurar$/);

  await expect(page.getByRole('img', { name: /qr code/i })).toBeVisible();
  await page.getByText('Não consigo ler o QR code').click();
  const secret = (await page.locator('.secret').innerText()).trim();

  await page.getByLabel('Código do autenticador').fill(totp(secret));
  await page.getByRole('button', { name: 'Ativar' }).click();

  const codes = page.getByRole('list', { name: 'Códigos de recuperação' }).getByRole('listitem');
  await expect(codes).toHaveCount(10);
  const recoveryCode = await codes.first().innerText();
  await page.getByRole('button', { name: /já guardei/i }).click();

  await expect(page.getByRole('heading', { name: /painel da equipe/i })).toBeVisible();
  await expect(page.getByRole('banner').getByText('Operação')).toBeVisible();

  // Login seguinte: a senha sozinha não basta.
  await page.getByRole('button', { name: 'Sair' }).click();
  await logIn(page, email);
  await expect(page).toHaveURL(/\/auth\/2fa$/);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/auth\/2fa$/);

  await page.getByLabel('Código do autenticador').fill('000000');
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  // O código de recuperação substitui o app autenticador.
  await page.getByRole('button', { name: /usar código de recuperação/i }).click();
  await page.getByLabel('Código de recuperação').fill(recoveryCode);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByRole('heading', { name: /painel da equipe/i })).toBeVisible();

  // Equipe não tem como desligar o 2FA pela interface.
  await page.getByRole('link', { name: 'Segurança' }).click();
  await expect(page.getByText(/não podem desativar o 2fa/i)).toBeVisible();
});

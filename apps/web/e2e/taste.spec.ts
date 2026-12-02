import { expect, test } from '@playwright/test';

const LANDING = process.env.E2E_LANDING_URL ?? 'http://localhost:8080';

test.describe('perfil de paladar', () => {
  test('a landing leva ao questionário pelo CTA "Descubra seu café"', async ({ page }) => {
    await page.goto(LANDING);
    const cta = page.getByRole('link', { name: 'Descubra seu café' }).first();
    await expect(cta).toBeVisible({ timeout: 15_000 });
    await expect(cta).toHaveAttribute('href', /localhost:5173\/descubra-seu-cafe$/);

    await page.goto((await cta.getAttribute('href')) ?? '');
    await expect(page.getByRole('heading', { name: 'Como você prepara seu café?' })).toBeVisible();
  });

  test('responde sem login, vê o perfil, edita a sugestão e o resultado sobrevive ao recarregar', async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) violations.push(message.text());
    });

    await page.goto('/descubra-seu-cafe');
    const answer = async (option: RegExp, button = 'Continuar'): Promise<void> => {
      await page.getByRole('radio', { name: option }).check({ force: true });
      await page.getByRole('button', { name: button }).click();
    };

    await answer(/^Coado/);
    await answer(/^Com leite/);
    await expect(page.getByRole('heading', { name: /que sabores/i })).toBeVisible();
    await page.getByRole('checkbox', { name: /^Frutas vermelhas/ }).check({ force: true });
    await page.getByRole('checkbox', { name: /^Cítricos/ }).check({ force: true });
    await expect(page.getByRole('checkbox', { name: /^Chocolate/ })).toBeDisabled();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await answer(/^Bastante/);
    await answer(/^Leve/);
    await answer(/^Variar um pouco/);
    await answer(/^Duas/, 'Ver meu perfil');

    await expect(page.getByRole('heading', { name: /seu perfil é frutado/i })).toBeVisible();
    await expect(page.getByLabel('Plano')).toHaveValue('PRO');
    await expect(page.getByLabel('Moagem')).toHaveValue('MEDIA');

    await page.getByLabel('Moagem').selectOption('GRAOS');
    await page.reload();
    await expect(page.getByRole('heading', { name: /seu perfil é frutado/i })).toBeVisible();
    await expect(page.getByLabel('Moagem')).toHaveValue('GRAOS');

    await page.getByRole('link', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL(/\/criar-conta$/);
    expect(violations).toEqual([]);
  });
});

import { expect, type Page, test } from '@playwright/test';
import { freshEmail, linkFromEmail, PASSWORD } from './support';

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

  /** Responde as 7 perguntas com um gosto de Clássico. */
  async function answerAsClassic(page: Page): Promise<void> {
    const steps: [RegExp, 'radio' | 'checkbox'][] = [
      [/^Prensa francesa/, 'radio'],
      [/^Puro/, 'radio'],
      [/^Chocolate/, 'checkbox'],
      [/^Pouca/, 'radio'],
      [/^Encorpado/, 'radio'],
      [/^Sei o que eu gosto/, 'radio'],
      [/^Até uma/, 'radio'],
    ];
    for (const [option, role] of steps) {
      await page.getByRole(role, { name: option }).check({ force: true });
      await page.getByRole('button', { name: /Continuar|Ver meu perfil/ }).click();
    }
  }

  test('o perfil respondido antes do cadastro chega à conta e as exclusões ficam gravadas', async ({
    page,
  }) => {
    await page.goto('/descubra-seu-cafe');
    await answerAsClassic(page);
    await expect(page.getByRole('heading', { name: /seu perfil é clássico/i })).toBeVisible();
    await page.getByLabel('Moagem').selectOption('GRAOS');

    const email = freshEmail('paladar');
    await page.getByRole('link', { name: 'Criar conta' }).click();
    await expect(page.getByText(/perfil de paladar \(clássico\) vai junto/i)).toBeVisible();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.getByRole('heading', { name: /falta só um clique/i })).toBeVisible();

    // Confirma em um navegador limpo, como quem abre o e-mail em outro aparelho:
    // o perfil precisa vir da conta, não do localStorage.
    await page.evaluate(() => {
      window.localStorage.clear();
    });
    await page.goto(await linkFromEmail(email, '/auth/confirmar-email'));
    await expect(page.getByRole('heading', { name: /sua conta/i })).toBeVisible();

    await page.getByRole('link', { name: 'Paladar', exact: true }).click();
    await expect(page.getByRole('heading', { name: /seu perfil é clássico/i })).toBeVisible();
    await expect(page.getByLabel('Moagem', { exact: true })).toHaveValue('GRAOS');

    await page.getByRole('checkbox', { name: 'Cítricos' }).check();
    await page.getByRole('button', { name: 'Salvar lista' }).click();
    await expect(page.getByText('Lista salva.')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'Cítricos' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Floral' })).not.toBeChecked();
  });
});

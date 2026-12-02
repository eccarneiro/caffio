import { defineConfig, devices } from '@playwright/test';

/**
 * E2E contra a stack inteira do Docker Compose (web, API, worker, Postgres, Redis e Mailpit):
 *   docker compose up -d --wait --build && pnpm --filter @caffio/web test:e2e
 * O endereço precisa ser o mesmo WEB_ORIGIN da API, senão a checagem de origem recusa as chamadas.
 */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.E2E_WEB_URL ?? 'http://localhost:5173',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

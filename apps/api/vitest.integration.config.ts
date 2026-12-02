import { defineConfig } from 'vitest/config';
import { nestSwc } from './vitest.shared.js';

export default defineConfig({
  plugins: [nestSwc],
  test: {
    include: ['test/integration/**/*.test.ts'],
    globalSetup: ['test/integration/global-setup.ts'],
    setupFiles: ['test/integration/setup-env.ts'],
    // Os arquivos compartilham um Postgres e um Redis: rodam em série.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});

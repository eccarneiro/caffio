import { defineConfig } from 'vitest/config';
import { nestSwc } from './vitest.shared.js';

export default defineConfig({
  plugins: [nestSwc],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
});

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vite-plus/test';
import { resetCsrfToken } from '../lib/api';

afterEach(() => {
  cleanup();
  resetCsrfToken();
});

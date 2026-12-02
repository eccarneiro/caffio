import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite-plus';

// Em desenvolvimento o Vite+ faz o papel do nginx de produção: serve o app e repassa
// `/api` para a API, de modo que o navegador só enxerga uma origem (cookies e CSRF dependem disso).
// O destino vem de API_PROXY_TARGET, no ambiente ou no `.env` da raiz do monorepo.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '../..', 'API_PROXY_');
  const apiTarget = process.env.API_PROXY_TARGET ?? env.API_PROXY_TARGET ?? 'http://localhost:3000';

  return {
    plugins: [react()],
    server: {
      // IPv4 explícito: é onde o Compose publica o `web`, então o conflito de porta aparece
      // na hora em vez de os dois modos responderem em paralelo.
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target: apiTarget } },
    },
    preview: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target: apiTarget } },
    },
    test: {
      environment: 'happy-dom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test/setup.ts'],
      restoreMocks: true,
    },
  };
});

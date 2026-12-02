import path from 'node:path';
import { defineConfig } from 'prisma/config';

// O Prisma 7 não carrega .env sozinho. Em desenvolvimento lemos o .env da raiz do monorepo;
// em produção e no CI as variáveis já vêm do ambiente.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, '../../.env'));
} catch {
  // sem .env: segue só com o ambiente
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // `prisma generate` não conecta ao banco, então um valor vazio basta no build.
    url: process.env.DATABASE_URL ?? '',
  },
});

/**
 * Dados fictícios para desenvolvimento. Uso: `pnpm db:seed`.
 * Recusa rodar em produção: as contas têm senha conhecida.
 */
import { hash } from '@node-rs/argon2';
import { parseEnv } from '../config/env.js';
import { PrismaService } from '../infra/prisma/prisma.service.js';

export const DEV_PASSWORD = 'caffio-dev-123';

const USERS = [
  { email: 'cliente@caffio.dev', role: 'CLIENTE' },
  { email: 'operador@caffio.dev', role: 'OPERADOR' },
  { email: 'admin@caffio.dev', role: 'ADMIN' },
] as const;

const env = parseEnv(process.env);
if (env.NODE_ENV === 'production') {
  console.error('O seed não roda com NODE_ENV=production.');
  process.exit(1);
}

const prisma = new PrismaService(env);
try {
  const passwordHash = await hash(DEV_PASSWORD);
  for (const user of USERS) {
    await prisma.user.upsert({
      where: { email: user.email },
      create: { ...user, passwordHash, emailVerifiedAt: new Date() },
      update: { role: user.role, passwordHash, emailVerifiedAt: new Date() },
    });
  }
  console.log(`Seed aplicado. Contas: ${USERS.map((u) => u.email).join(', ')}`);
  console.log(
    `Senha de todas: ${DEV_PASSWORD}. Operador e admin configuram o 2FA no primeiro login.`,
  );
} finally {
  await prisma.$disconnect();
}

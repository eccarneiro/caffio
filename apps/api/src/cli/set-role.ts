/**
 * Define o papel de uma conta existente. É assim que nasce o primeiro admin em produção:
 * a pessoa se cadastra pelo site, confirma o e-mail e depois é promovida por aqui.
 * Uso: `node dist/cli/set-role.js <email> <CLIENTE|OPERADOR|ADMIN>`
 */
import { emailSchema, roleSchema } from '@caffio/shared';
import { parseEnv } from '../config/env.js';
import { PrismaService } from '../infra/prisma/prisma.service.js';

const email = emailSchema.safeParse(process.argv[2]);
const role = roleSchema.safeParse(process.argv[3]);
if (!email.success || !role.success) {
  console.error('Uso: node dist/cli/set-role.js <email> <CLIENTE|OPERADOR|ADMIN>');
  process.exit(1);
}

const prisma = new PrismaService(parseEnv(process.env));
try {
  const { count } = await prisma.user.updateMany({
    where: { email: email.data },
    data: { role: role.data },
  });
  if (count === 0) {
    console.error('Nenhuma conta com esse e-mail. A pessoa precisa se cadastrar antes.');
    process.exitCode = 1;
  } else {
    console.log(`Papel atualizado para ${role.data}.`);
    if (role.data !== 'CLIENTE') {
      console.log('No próximo acesso a conta será obrigada a configurar o 2FA.');
    }
  }
} finally {
  await prisma.$disconnect();
}

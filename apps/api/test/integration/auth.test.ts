import { apiErrorResponseSchema, sessionResponseSchema } from '@caffio/shared';
import { Controller, Get } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Roles } from '../../src/auth/decorators.js';
import { EMAIL_QUEUE } from '../../src/email/email.types.js';
import {
  type Browser,
  createStack,
  ORIGIN,
  PASSWORD,
  setCookies,
  type Stack,
  tokenIn,
} from './stack.js';

@Controller('probe')
class ProbeController {
  /** Sem decorator nenhum: precisa nascer protegida. */
  @Get('default')
  byDefault() {
    return { ok: true };
  }

  @Roles('ADMIN')
  @Get('admin')
  admin() {
    return { ok: true };
  }

  @Roles('ADMIN', 'OPERADOR')
  @Get('staff')
  staff() {
    return { ok: true };
  }
}

const errorCode = (res: Response) => apiErrorResponseSchema.parse(res.body).error.code;
const sessionCookie = (res: Response) =>
  setCookies(res).find((cookie) => cookie.startsWith('caffio_sid='));

describe('autenticação', () => {
  let stack: Stack;
  let browser: Browser;
  const ada = 'ada@example.com';

  beforeAll(async () => {
    stack = await createStack({ controllers: [ProbeController] });
  });
  afterAll(async () => {
    await stack.close();
  });
  beforeEach(async () => {
    await stack.reset();
    browser = await stack.browser();
  });

  async function loginAs(email: string, password = PASSWORD): Promise<Browser> {
    const other = await stack.browser();
    await other.post('/auth/login', { email, password }).expect(200);
    return other;
  }

  describe('cadastro e confirmação de e-mail', () => {
    it('cria a conta, exige confirmação e entra pelo link', async () => {
      const signup = await browser.post('/auth/signup', {
        email: ' Ada@Example.com ',
        password: PASSWORD,
      });
      expect(signup.status).toBe(202);
      expect(sessionCookie(signup)).toBeUndefined();

      const mail = await stack.outbox.next(ada);
      expect(mail.subject).toBe('Confirme seu e-mail na Caff.io');
      expect(mail.text).toContain(`${ORIGIN}/auth/confirmar-email#token=`);

      const early = await browser.post('/auth/login', { email: ada, password: PASSWORD });
      expect(early.status).toBe(403);
      expect(errorCode(early)).toBe('EMAIL_NOT_VERIFIED');
      // O login reenviou a confirmação, e só o link mais novo vale.
      const resent = await stack.outbox.next(ada, 1);
      const stale = await browser.post('/auth/verify-email', { token: tokenIn(mail) });
      expect(errorCode(stale)).toBe('TOKEN_INVALID');

      const verified = await browser
        .post('/auth/verify-email', { token: tokenIn(resent) })
        .expect(200);
      expect(sessionResponseSchema.parse(verified.body)).toMatchObject({
        user: { email: ada, role: 'CLIENTE', emailVerified: true, twoFactorEnabled: false },
        mfa: 'OK',
      });
      const cookie = sessionCookie(verified);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toMatch(/Path=\//i);

      await browser.get('/auth/me').expect(200);
    });

    it('guarda a senha só como hash argon2id', async () => {
      await browser.post('/auth/signup', { email: ada, password: PASSWORD }).expect(202);
      const user = await stack.prisma.user.findUniqueOrThrow({ where: { email: ada } });
      expect(user.passwordHash).toMatch(/^\$argon2id\$/);
      expect(user.passwordHash).not.toContain(PASSWORD);
    });

    it('responde igual para e-mail já cadastrado e avisa o dono por e-mail', async () => {
      await stack.createUser(ada);
      const fresh = await browser.post('/auth/signup', {
        email: 'novo@example.com',
        password: PASSWORD,
      });
      const taken = await browser.post('/auth/signup', {
        email: ada,
        password: 'outra senha qualquer',
      });
      expect(taken.status).toBe(fresh.status);
      expect(taken.body).toEqual(fresh.body);

      expect((await stack.outbox.next(ada)).subject).toBe('Você já tem conta na Caff.io');
      await loginAs(ada);
      await browser
        .post('/auth/login', { email: ada, password: 'outra senha qualquer' })
        .expect(401);
    });

    it('enquanto não confirmada, um novo cadastro substitui a senha e o link anterior', async () => {
      await browser.post('/auth/signup', { email: ada, password: 'senha do invasor' }).expect(202);
      const first = await stack.outbox.next(ada);
      await browser.post('/auth/signup', { email: ada, password: PASSWORD }).expect(202);
      const second = await stack.outbox.next(ada, 1);

      expect(errorCode(await browser.post('/auth/verify-email', { token: tokenIn(first) }))).toBe(
        'TOKEN_INVALID',
      );
      await browser.post('/auth/verify-email', { token: tokenIn(second) }).expect(200);
      await loginAs(ada);
      await browser.post('/auth/login', { email: ada, password: 'senha do invasor' }).expect(401);
    });

    it('valida e-mail e senha', async () => {
      const res = await browser.post('/auth/signup', { email: 'x', password: 'curta' });
      expect(res.status).toBe(400);
      const { error } = apiErrorResponseSchema.parse(res.body);
      expect(error.details?.map((detail) => detail.path).sort()).toEqual(['email', 'password']);
    });
  });

  describe('login com senha', () => {
    it('responde igual para senha errada e para e-mail inexistente', async () => {
      await stack.createUser(ada);
      const wrong = await browser.post('/auth/login', { email: ada, password: 'senha errada!' });
      const unknown = await browser.post('/auth/login', {
        email: 'ninguem@example.com',
        password: PASSWORD,
      });
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrong.body).toMatchObject({ error: { message: 'E-mail ou senha incorretos.' } });
      expect((unknown.body as { error: { message: string } }).error.message).toBe(
        'E-mail ou senha incorretos.',
      );
    });

    it('conta só com link mágico não entra por senha', async () => {
      await stack.prisma.user.create({ data: { email: ada, emailVerifiedAt: new Date() } });
      await browser.post('/auth/login', { email: ada, password: PASSWORD }).expect(401);
    });

    it('bloqueia a força bruta: depois de 10 erros, nem a senha certa entra', async () => {
      await stack.createUser(ada);
      for (let i = 0; i < 10; i += 1) {
        await browser
          .post('/auth/login', { email: ada, password: `errada-${String(i)}` })
          .expect(401);
      }
      const blocked = await browser.post('/auth/login', { email: ada, password: PASSWORD });
      expect(blocked.status).toBe(429);
      expect(errorCode(blocked)).toBe('RATE_LIMITED');
      expect(Number(blocked.get('retry-after'))).toBeGreaterThan(0);
      // Outra conta não é afetada.
      await stack.createUser('grace@example.com');
      await loginAs('grace@example.com');
    });

    it('limita tentativas por IP', async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 21; i += 1) {
        const res = await browser.post('/auth/login', {
          email: `u${String(i)}@example.com`,
          password: 'x',
        });
        statuses.push(res.status);
      }
      expect(statuses.slice(0, 20).every((status) => status === 401)).toBe(true);
      expect(statuses[20]).toBe(429);
    });

    it('logout encerra a sessão', async () => {
      await stack.createUser(ada);
      const session = await loginAs(ada);
      await session.get('/auth/me').expect(200);
      await session.post('/auth/logout').expect(204);
      await session.get('/auth/me').expect(401);
    });

    it('sessão de usuário apagado deixa de valer', async () => {
      const user = await stack.createUser(ada);
      const session = await loginAs(ada);
      await stack.prisma.user.delete({ where: { id: user.id } });
      await session.get('/auth/me').expect(401);
    });
  });

  describe('link mágico', () => {
    it('entra pelo link, que só funciona uma vez', async () => {
      await stack.createUser(ada);
      await browser.post('/auth/magic-link', { email: ada }).expect(202);
      const mail = await stack.outbox.next(ada);
      expect(mail.text).toContain(`${ORIGIN}/auth/link#token=`);

      const token = tokenIn(mail);
      await browser.post('/auth/magic-link/consume', { token }).expect(200);
      await browser.get('/auth/me').expect(200);

      const again = await (await stack.browser()).post('/auth/magic-link/consume', { token });
      expect(again.status).toBe(400);
      expect(errorCode(again)).toBe('TOKEN_INVALID');
    });

    it('responde igual para e-mail inexistente e não envia nada', async () => {
      await stack.createUser(ada);
      const known = await browser.post('/auth/magic-link', { email: ada });
      const unknown = await browser.post('/auth/magic-link', { email: 'ninguem@example.com' });
      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);
      await stack.outbox.next(ada);
      expect(stack.outbox.to('ninguem@example.com')).toHaveLength(0);
    });

    it('link expirado não entra', async () => {
      await stack.createUser(ada);
      await browser.post('/auth/magic-link', { email: ada }).expect(202);
      const token = tokenIn(await stack.outbox.next(ada));
      await stack.prisma.authToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      expect(errorCode(await browser.post('/auth/magic-link/consume', { token }))).toBe(
        'TOKEN_INVALID',
      );
    });

    it('um token de um tipo não serve para outro fluxo', async () => {
      await stack.createUser(ada);
      await browser.post('/auth/magic-link', { email: ada }).expect(202);
      const token = tokenIn(await stack.outbox.next(ada));
      const res = await browser.post('/auth/password/reset', { token, password: 'senha nova 123' });
      expect(errorCode(res)).toBe('TOKEN_INVALID');
    });

    it('limita os e-mails por endereço', async () => {
      await stack.createUser(ada);
      for (let i = 0; i < 3; i += 1)
        await browser.post('/auth/magic-link', { email: ada }).expect(202);
      await browser.post('/auth/magic-link', { email: ada }).expect(429);
    });

    it('o job sai do Redis depois do envio, sem deixar o link guardado', async () => {
      await stack.createUser(ada);
      await browser.post('/auth/magic-link', { email: ada }).expect(202);
      await stack.outbox.next(ada);
      const queue = stack.app.get<Queue>(getQueueToken(EMAIL_QUEUE));
      await expect
        .poll(() => queue.getJobCounts('completed', 'active', 'waiting'))
        .toEqual({
          completed: 0,
          active: 0,
          waiting: 0,
        });
    });
  });

  describe('senha: recuperação e troca', () => {
    it('redefine a senha, derruba as sessões abertas e avisa por e-mail', async () => {
      await stack.createUser(ada);
      const oldSession = await loginAs(ada);

      await browser.post('/auth/password/forgot', { email: ada }).expect(202);
      const mail = await stack.outbox.next(ada);
      expect(mail.text).toContain(`${ORIGIN}/auth/redefinir-senha#token=`);
      const token = tokenIn(mail);

      const reset = await browser.post('/auth/password/reset', {
        token,
        password: 'senha nova 123',
      });
      expect(reset.status).toBe(204);
      expect(sessionCookie(reset)).toBeUndefined();

      await oldSession.get('/auth/me').expect(401);
      await browser.post('/auth/login', { email: ada, password: PASSWORD }).expect(401);
      await loginAs(ada, 'senha nova 123');
      expect((await stack.outbox.next(ada, 1)).subject).toBe('Sua senha da Caff.io foi alterada');

      const reuse = await browser.post('/auth/password/reset', {
        token,
        password: 'terceira senha',
      });
      expect(errorCode(reuse)).toBe('TOKEN_INVALID');
    });

    it('"esqueci a senha" responde igual para e-mail inexistente', async () => {
      await stack.createUser(ada);
      const known = await browser.post('/auth/password/forgot', { email: ada });
      const unknown = await browser.post('/auth/password/forgot', { email: 'ninguem@example.com' });
      expect(unknown.status).toBe(202);
      expect(unknown.body).toEqual(known.body);
    });

    it('troca de senha exige a atual, mantém esta sessão e derruba as outras', async () => {
      await stack.createUser(ada);
      const here = await loginAs(ada);
      const elsewhere = await loginAs(ada);

      const wrong = await here.post('/auth/password/change', {
        currentPassword: 'não é essa',
        newPassword: 'senha nova 123',
      });
      expect(wrong.status).toBe(400);

      await here
        .post('/auth/password/change', { currentPassword: PASSWORD, newPassword: 'senha nova 123' })
        .expect(204);
      await here.get('/auth/me').expect(200);
      await elsewhere.get('/auth/me').expect(401);
      await loginAs(ada, 'senha nova 123');
    });

    it('"sair de todos os dispositivos" encerra todas as sessões', async () => {
      await stack.createUser(ada);
      const here = await loginAs(ada);
      const elsewhere = await loginAs(ada);
      await here.post('/auth/logout-all').expect(204);
      await here.get('/auth/me').expect(401);
      await elsewhere.get('/auth/me').expect(401);
    });
  });

  describe('CSRF', () => {
    it('recusa requisição que altera estado sem o token', async () => {
      const res = await browser.agent
        .post('/api/auth/login')
        .send({ email: ada, password: PASSWORD });
      expect(res.status).toBe(403);
      expect(errorCode(res)).toBe('CSRF_INVALID');
    });

    it('recusa token que não bate com o cookie', async () => {
      const res = await browser.agent
        .post('/api/auth/login')
        .set('x-csrf-token', 'a'.repeat(43))
        .send({ email: ada, password: PASSWORD });
      expect(errorCode(res)).toBe('CSRF_INVALID');
    });

    it('recusa requisição vinda de outra origem, mesmo com o token certo', async () => {
      const res = await browser
        .post('/auth/login', { email: ada, password: PASSWORD })
        .set('origin', 'https://evil.example');
      expect(res.status).toBe(403);
      expect(errorCode(res)).toBe('CSRF_INVALID');
    });

    it('o cookie de CSRF pode ser lido pelo front, e o token se mantém entre chamadas', async () => {
      const first = await browser.agent.get('/api/auth/csrf');
      const cookie = setCookies(first).find((c) => c.startsWith('caffio_csrf='));
      expect(cookie).toBeDefined();
      expect(cookie).not.toMatch(/HttpOnly/i);
      const second = await browser.agent.get('/api/auth/csrf');
      expect(second.body).toEqual(first.body);
    });
  });

  describe('RBAC', () => {
    it('rota sem decorator exige sessão', async () => {
      const res = await browser.get('/probe/default');
      expect(res.status).toBe(401);
      expect(errorCode(res)).toBe('UNAUTHENTICATED');
      await browser.get('/auth/me').expect(401);
    });

    it('cliente não acessa rota de admin nem de equipe', async () => {
      await stack.createUser(ada);
      const session = await loginAs(ada);
      await session.get('/probe/default').expect(200);
      const res = await session.get('/probe/admin');
      expect(res.status).toBe(403);
      expect(errorCode(res)).toBe('FORBIDDEN');
      await session.get('/probe/staff').expect(403);
    });

    it('mudança de papel vale na requisição seguinte, sem novo login', async () => {
      const user = await stack.createUser(ada);
      const session = await loginAs(ada);
      await session.get('/probe/default').expect(200);
      await stack.prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
      // Virou equipe sem 2FA: perde o acesso até configurar.
      expect(errorCode(await session.get('/probe/default'))).toBe('MFA_REQUIRED');
    });
  });
});

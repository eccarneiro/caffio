import { CSRF_HEADER, type Role } from '@caffio/shared';
import type { INestApplicationContext, ModuleMetadata } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Redis } from 'ioredis';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { AppModule } from '../../src/app.module.js';
import { PasswordService } from '../../src/auth/password.service.js';
import { configureApp } from '../../src/configure-app.js';
import { EMAIL_SENDER, type EmailMessage, type EmailSender } from '../../src/email/email.types.js';
import type { User } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/infra/prisma/prisma.service.js';
import { REDIS } from '../../src/infra/redis/redis.module.js';
import { WorkerModule } from '../../src/worker.module.js';

export const ORIGIN = 'http://localhost:5173';
export const PASSWORD = 'correct horse battery';

/** Caixa de saída em memória: o worker real renderiza e "envia" para cá. */
export class Outbox implements EmailSender {
  readonly messages: EmailMessage[] = [];

  send(message: EmailMessage): Promise<void> {
    this.messages.push(message);
    return Promise.resolve();
  }

  to(address: string): EmailMessage[] {
    return this.messages.filter((message) => message.to === address);
  }

  /** Espera o próximo e-mail para o endereço, além dos `already` já vistos. */
  async next(address: string, already = 0): Promise<EmailMessage> {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const message = this.to(address)[already];
      if (message) return message;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Nenhum e-mail novo para ${address}`);
  }
}

/** Cabeçalhos Set-Cookie da resposta, sempre como lista. */
export function setCookies(res: { headers: Record<string, unknown> }): string[] {
  const value = res.headers['set-cookie'];
  return Array.isArray(value) ? value.map(String) : [];
}

export function tokenIn(message: EmailMessage): string {
  const token = /#token=([\w-]{43})/.exec(message.text)?.[1];
  if (!token) throw new Error(`Sem token no e-mail "${message.subject}"`);
  return token;
}

/** Navegador de teste: guarda cookies e repete o token CSRF, como o front faz. */
export class Browser {
  readonly agent: TestAgent;
  private csrfToken = '';

  constructor(private readonly app: NestExpressApplication) {
    this.agent = request.agent(app.getHttpServer());
  }

  async open(): Promise<this> {
    const res = await this.agent.get('/api/auth/csrf').expect(200);
    this.csrfToken = (res.body as { csrfToken: string }).csrfToken;
    return this;
  }

  get(path: string) {
    return this.agent.get(`/api${path}`);
  }

  post(path: string, body: object = {}) {
    return this.agent
      .post(`/api${path}`)
      .set('origin', ORIGIN)
      .set(CSRF_HEADER, this.csrfToken)
      .send(body);
  }

  put(path: string, body: object = {}) {
    return this.agent
      .put(`/api${path}`)
      .set('origin', ORIGIN)
      .set(CSRF_HEADER, this.csrfToken)
      .send(body);
  }
}

export interface Stack {
  app: NestExpressApplication;
  outbox: Outbox;
  prisma: PrismaService;
  browser(): Promise<Browser>;
  /** Cria direto no banco uma conta já confirmada, com a senha padrão dos testes. */
  createUser(email: string, role?: Role): Promise<User>;
  /** Limpa banco e Redis entre os testes, sem derrubar as filas. */
  reset(): Promise<void>;
  close(): Promise<void>;
}

/** Sobe a API e o worker reais, trocando só o envio de e-mail por uma caixa em memória. */
export async function createStack(extra: Pick<ModuleMetadata, 'controllers'> = {}): Promise<Stack> {
  const outbox = new Outbox();
  const appRef = await Test.createTestingModule({ imports: [AppModule], ...extra }).compile();
  const app = appRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  const workerRef = await Test.createTestingModule({ imports: [WorkerModule] })
    .overrideProvider(EMAIL_SENDER)
    .useValue(outbox)
    .compile();
  const worker: INestApplicationContext = await workerRef.init();

  const prisma = app.get(PrismaService);
  const redis = app.get<Redis>(REDIS);
  const passwords = app.get(PasswordService);
  const passwordHash = await passwords.hash(PASSWORD);

  return {
    app,
    outbox,
    prisma,
    browser: () => new Browser(app).open(),
    createUser: (email, role = 'CLIENTE') =>
      prisma.user.create({ data: { email, role, passwordHash, emailVerifiedAt: new Date() } }),
    async reset() {
      outbox.messages.length = 0;
      await prisma.user.deleteMany();
      for (const pattern of ['rl:*', 'sess:*', 'user_sess:*', 'totp:*']) {
        const keys = await redis.keys(pattern);
        if (keys.length > 0) await redis.del(...keys);
      }
    },
    async close() {
      await worker.close();
      await app.close();
    },
  };
}

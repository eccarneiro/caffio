import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/infra/prisma/prisma.service.js';
import { REDIS } from '../../src/infra/redis/redis.module.js';
import { createApp } from './create-app.js';

describe('health checks', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('GET /health responde 200 com banco e Redis de pé', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', checks: { database: 'up', redis: 'up' } });
  });

  it('GET /health/live responde sem consultar dependências', async () => {
    const res = await request(app.getHttpServer()).get('/health/live').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('os health checks ficam fora do prefixo /api', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(404);
  });

  it('a migration inicial criou a tabela de usuários', async () => {
    const prisma = app.get(PrismaService);
    const user = await prisma.user.create({ data: { email: 'ada@example.com' } });
    expect(user.role).toBe('CLIENTE');
    expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
    await expect(prisma.user.create({ data: { email: 'ada@example.com' } })).rejects.toThrow();
    await prisma.user.delete({ where: { id: user.id } });
  });

  it('GET /health responde 503 quando o Redis cai', async () => {
    const degraded = await createApp();
    try {
      degraded.get<Redis>(REDIS).disconnect();
      const res = await request(degraded.getHttpServer()).get('/health').expect(503);
      expect(res.body).toEqual({ status: 'degraded', checks: { database: 'up', redis: 'down' } });
    } finally {
      await degraded.get(PrismaService).$disconnect();
    }
  });
});

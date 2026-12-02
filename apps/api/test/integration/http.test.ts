import { apiErrorResponseSchema } from '@caffio/shared';
import { Body, Controller, Get, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Public, SkipCsrf } from '../../src/auth/decorators.js';
import { AppError } from '../../src/common/errors/app-error.js';
import { ZodValidationPipe } from '../../src/common/validation/zod-validation.pipe.js';
import { createApp } from './create-app.js';

const echoSchema = z.object({ email: z.email(), xicaras: z.number().int().min(1) });

/**
 * Rotas só de teste, para exercitar o pipeline HTTP real sem criar endpoints de produção.
 * São públicas e sem CSRF porque aqui o assunto é validação e erros; os guards têm testes próprios.
 */
@Public()
@SkipCsrf()
@Controller('probe')
class ProbeController {
  @Post('echo')
  echo(@Body(new ZodValidationPipe(echoSchema)) body: z.infer<typeof echoSchema>) {
    return body;
  }

  @Get('conflict')
  conflict(): never {
    throw new AppError('CONFLICT', 409, 'Este e-mail já tem cadastro.');
  }

  @Get('boom')
  boom(): never {
    throw new Error('falha interna com segredo: senha=hunter2');
  }
}

describe('pipeline HTTP', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp({ controllers: [ProbeController] });
  });
  afterAll(async () => {
    await app.close();
  });

  it('entrada válida passa pelo pipe do Zod', async () => {
    const body = { email: 'ada@example.com', xicaras: 3 };
    const res = await request(app.getHttpServer()).post('/api/probe/echo').send(body).expect(201);
    expect(res.body).toEqual(body);
  });

  it('entrada inválida vira 400 VALIDATION_ERROR com o campo apontado', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/probe/echo')
      .send({ email: 'não é e-mail', xicaras: 0 })
      .expect(400);
    const { error } = apiErrorResponseSchema.parse(res.body);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details?.map((d) => d.path).sort()).toEqual(['email', 'xicaras']);
  });

  it('AppError mantém código, status e mensagem', async () => {
    const res = await request(app.getHttpServer()).get('/api/probe/conflict').expect(409);
    expect(apiErrorResponseSchema.parse(res.body).error).toMatchObject({
      code: 'CONFLICT',
      message: 'Este e-mail já tem cadastro.',
    });
  });

  it('erro inesperado vira 500 genérico, sem vazar a mensagem interna', async () => {
    const res = await request(app.getHttpServer()).get('/api/probe/boom').expect(500);
    expect(apiErrorResponseSchema.parse(res.body).error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });

  it('rota inexistente vira 404 no formato padrão', async () => {
    const res = await request(app.getHttpServer()).get('/api/nao-existe').expect(404);
    expect(apiErrorResponseSchema.parse(res.body).error.code).toBe('NOT_FOUND');
  });

  it('JSON malformado vira 400 no formato padrão', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/probe/echo')
      .set('content-type', 'application/json')
      .send('{"email":')
      .expect(400);
    expect(apiErrorResponseSchema.parse(res.body).error.code).toBe('VALIDATION_ERROR');
  });

  it('toda resposta carrega um ID de requisição, também no corpo do erro', async () => {
    const res = await request(app.getHttpServer()).get('/api/nao-existe');
    const id = res.headers['x-request-id'];
    expect(id).toMatch(/^[\w-]{8,64}$/);
    expect(apiErrorResponseSchema.parse(res.body).error.requestId).toBe(id);
  });

  it('reaproveita um x-request-id bem formado e descarta um malformado', async () => {
    const ok = await request(app.getHttpServer())
      .get('/health/live')
      .set('x-request-id', 'req-12345678');
    expect(ok.headers['x-request-id']).toBe('req-12345678');
    const bad = await request(app.getHttpServer())
      .get('/health/live')
      .set('x-request-id', 'a b\tc<script>');
    expect(bad.headers['x-request-id']).not.toContain('<script>');
  });

  it('envia os cabeçalhos de segurança do Helmet', async () => {
    const res = await request(app.getHttpServer()).get('/health/live');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('o CORS só libera a origem do web', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/health/live')
      .set('origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const other = await request(app.getHttpServer())
      .get('/health/live')
      .set('origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });
});

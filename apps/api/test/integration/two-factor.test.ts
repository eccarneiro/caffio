import {
  apiErrorResponseSchema,
  recoveryCodesResponseSchema,
  sessionResponseSchema,
  twoFactorSetupResponseSchema,
} from '@caffio/shared';
import { Controller, Get } from '@nestjs/common';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Roles } from '../../src/auth/decorators.js';
import { currentStep, totpAt } from '../../src/auth/totp.js';
import { type Browser, createStack, PASSWORD, setCookies, type Stack } from './stack.js';

@Controller('probe')
class ProbeController {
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
const sid = (res: Response) =>
  setCookies(res)
    .find((cookie) => cookie.startsWith('caffio_sid='))
    ?.split(';')[0];

describe('verificação em duas etapas', () => {
  let stack: Stack;
  const admin = 'admin@example.com';
  /** Passo TOTP no início do teste. Cada passo só vale uma vez, então os testes usam `step` e `step + 1`. */
  let step: number;

  beforeAll(async () => {
    stack = await createStack({ controllers: [ProbeController] });
  });
  afterAll(async () => {
    await stack.close();
  });
  beforeEach(async () => {
    await stack.reset();
    step = currentStep(Date.now());
  });

  async function login(email: string): Promise<{ browser: Browser; res: Response }> {
    const browser = await stack.browser();
    const res = await browser.post('/auth/login', { email, password: PASSWORD }).expect(200);
    return { browser, res };
  }

  /** Faz o login e ativa o 2FA, devolvendo o segredo e os códigos de recuperação. */
  async function enroll(email: string) {
    const { browser } = await login(email);
    const setup = twoFactorSetupResponseSchema.parse(
      (await browser.post('/auth/2fa/setup').expect(200)).body,
    );
    const enabled = await browser
      .post('/auth/2fa/enable', { code: totpAt(setup.secret, step) })
      .expect(200);
    const { recoveryCodes } = recoveryCodesResponseSchema.parse(enabled.body);
    return { browser, secret: setup.secret, recoveryCodes, enabled };
  }

  it('admin sem 2FA não acessa nada além da configuração do 2FA', async () => {
    await stack.createUser(admin, 'ADMIN');
    const { browser, res } = await login(admin);
    expect(sessionResponseSchema.parse(res.body).mfa).toBe('SETUP_REQUIRED');

    for (const path of ['/probe/admin', '/probe/staff']) {
      const blocked = await browser.get(path);
      expect(blocked.status).toBe(403);
      expect(errorCode(blocked)).toBe('MFA_REQUIRED');
    }
    const change = await browser.post('/auth/password/change', {
      currentPassword: PASSWORD,
      newPassword: 'senha nova 123',
    });
    expect(errorCode(change)).toBe('MFA_REQUIRED');

    expect(sessionResponseSchema.parse((await browser.get('/auth/me').expect(200)).body).mfa).toBe(
      'SETUP_REQUIRED',
    );
  });

  it('operador também é obrigado a configurar', async () => {
    await stack.createUser('op@example.com', 'OPERADOR');
    const { browser, res } = await login('op@example.com');
    expect(sessionResponseSchema.parse(res.body).mfa).toBe('SETUP_REQUIRED');
    expect(errorCode(await browser.get('/probe/staff'))).toBe('MFA_REQUIRED');
  });

  it('ativa o 2FA, libera o acesso e troca o ID da sessão', async () => {
    await stack.createUser(admin, 'ADMIN');
    const { browser, res } = await login(admin);
    const setup = twoFactorSetupResponseSchema.parse(
      (await browser.post('/auth/2fa/setup').expect(200)).body,
    );
    expect(setup.otpauthUrl).toContain(`secret=${setup.secret}`);
    expect(setup.otpauthUrl).toContain('issuer=Caff.io');

    const wrong = await browser.post('/auth/2fa/enable', { code: '000000' });
    expect(wrong.status).toBe(400);
    expect(errorCode(await browser.get('/probe/admin'))).toBe('MFA_REQUIRED');

    const enabled = await browser
      .post('/auth/2fa/enable', { code: totpAt(setup.secret, step) })
      .expect(200);
    const { recoveryCodes } = recoveryCodesResponseSchema.parse(enabled.body);
    expect(recoveryCodes).toHaveLength(10);
    expect(new Set(recoveryCodes).size).toBe(10);
    expect(sid(enabled)).toBeDefined();
    expect(sid(enabled)).not.toBe(sid(res));

    await browser.get('/probe/admin').expect(200);

    // No banco, o segredo fica cifrado e os códigos de recuperação, só em hash.
    const row = await stack.prisma.user.findUniqueOrThrow({
      where: { email: admin },
      include: { recoveryCodes: true },
    });
    expect(row.totpSecretEnc).toMatch(/^v1\./);
    expect(row.totpSecretEnc).not.toContain(setup.secret);
    const stored = row.recoveryCodes.map((code) => code.codeHash);
    expect(stored).toHaveLength(10);
    expect(stored.some((hash) => recoveryCodes.includes(hash))).toBe(false);
  });

  it('nos logins seguintes exige o código, e cada código só vale uma vez', async () => {
    await stack.createUser(admin, 'ADMIN');
    const { secret } = await enroll(admin);

    const { browser, res } = await login(admin);
    expect(sessionResponseSchema.parse(res.body).mfa).toBe('REQUIRED');
    expect(errorCode(await browser.get('/probe/admin'))).toBe('MFA_REQUIRED');

    // O código do passo já usado na ativação é recusado (proteção contra reuso).
    const replay = await browser.post('/auth/2fa/verify', { code: totpAt(secret, step) });
    expect(replay.status).toBe(400);
    expect(errorCode(await browser.get('/probe/admin'))).toBe('MFA_REQUIRED');

    const ok = await browser
      .post('/auth/2fa/verify', { code: totpAt(secret, step + 1) })
      .expect(200);
    expect(sessionResponseSchema.parse(ok.body).mfa).toBe('OK');
    expect(sid(ok)).not.toBe(sid(res));
    await browser.get('/probe/admin').expect(200);
  });

  it('link mágico não pula o segundo fator', async () => {
    await stack.createUser(admin, 'ADMIN');
    await enroll(admin);
    const browser = await stack.browser();
    await browser.post('/auth/magic-link', { email: admin }).expect(202);
    const token = /#token=([\w-]{43})/.exec((await stack.outbox.next(admin)).text)?.[1];
    const res = await browser.post('/auth/magic-link/consume', { token }).expect(200);
    expect(sessionResponseSchema.parse(res.body).mfa).toBe('REQUIRED');
    expect(errorCode(await browser.get('/probe/admin'))).toBe('MFA_REQUIRED');
  });

  it('código de recuperação entra uma única vez', async () => {
    await stack.createUser(admin, 'ADMIN');
    const { recoveryCodes } = await enroll(admin);
    const recoveryCode = recoveryCodes[0] ?? '';

    const first = await login(admin);
    await first.browser
      .post('/auth/2fa/verify', { recoveryCode: recoveryCode.toUpperCase() })
      .expect(200);
    await first.browser.get('/probe/admin').expect(200);

    const second = await login(admin);
    await second.browser.post('/auth/2fa/verify', { recoveryCode }).expect(400);
    expect(errorCode(await second.browser.get('/probe/admin'))).toBe('MFA_REQUIRED');
  });

  it('bloqueia depois de 5 códigos errados, inclusive para o código certo', async () => {
    await stack.createUser(admin, 'ADMIN');
    const { secret } = await enroll(admin);
    const { browser } = await login(admin);
    for (let i = 0; i < 5; i += 1) {
      await browser.post('/auth/2fa/verify', { code: '000000' }).expect(400);
    }
    const blocked = await browser.post('/auth/2fa/verify', { code: totpAt(secret, step + 1) });
    expect(blocked.status).toBe(429);
    expect(errorCode(await browser.get('/probe/admin'))).toBe('MFA_REQUIRED');
  });

  it('equipe não pode desligar o 2FA', async () => {
    await stack.createUser(admin, 'ADMIN');
    const { browser, secret } = await enroll(admin);
    const res = await browser.post('/auth/2fa/disable', {
      password: PASSWORD,
      code: totpAt(secret, step + 1),
    });
    expect(res.status).toBe(403);
    expect(errorCode(res)).toBe('FORBIDDEN');
  });

  it('cliente pode ativar por escolha e desligar com senha e código', async () => {
    const ada = 'ada@example.com';
    await stack.createUser(ada);
    const { browser, secret, enabled } = await enroll(ada);
    expect(enabled.status).toBe(200);

    const next = await login(ada);
    expect(sessionResponseSchema.parse(next.res.body).mfa).toBe('REQUIRED');
    expect(errorCode(await next.browser.post('/auth/logout-all'))).toBe('MFA_REQUIRED');

    const code = totpAt(secret, step + 1);
    await browser.post('/auth/2fa/disable', { password: 'senha errada!', code }).expect(400);
    await browser.post('/auth/2fa/disable', { password: PASSWORD, code: '000000' }).expect(400);
    await browser.post('/auth/2fa/disable', { password: PASSWORD, code }).expect(204);

    const user = await stack.prisma.user.findUniqueOrThrow({
      where: { email: ada },
      include: { recoveryCodes: true },
    });
    expect(user.totpEnabledAt).toBeNull();
    expect(user.totpSecretEnc).toBeNull();
    expect(user.recoveryCodes).toHaveLength(0);
    expect(sessionResponseSchema.parse((await login(ada)).res.body).mfa).toBe('OK');
  });

  it('não deixa configurar de novo com o 2FA já ativo, nem ativar sem começar', async () => {
    await stack.createUser(admin, 'ADMIN');
    const fresh = await login(admin);
    await fresh.browser.post('/auth/2fa/enable', { code: '123456' }).expect(409);
    const { browser } = await enroll(admin);
    await browser.post('/auth/2fa/setup').expect(409);
  });
});

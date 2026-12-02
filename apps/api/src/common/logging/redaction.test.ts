import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { maskCpf, maskEmail, maskPhone, redactionOptions, scrubText } from './redaction.js';

/** Logger real do pino, com as mesmas opções da aplicação, escrevendo em memória. */
function capture(): {
  logger: pino.Logger;
  lines: () => Record<string, unknown>[];
  raw: () => string;
} {
  let out = '';
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      out += chunk.toString();
      done();
    },
  });
  return {
    logger: pino({ ...redactionOptions }, stream),
    raw: () => out,
    lines: () =>
      out
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as Record<string, unknown>),
  };
}

describe('máscaras', () => {
  it('e-mail mantém a primeira letra e o domínio', () => {
    expect(maskEmail('ada.lovelace@example.com')).toBe('a***@example.com');
    expect(maskEmail('sem-arroba')).toBe('[REDACTED]');
  });

  it('CPF mantém só os dois últimos dígitos, formatado ou não', () => {
    expect(maskCpf('529.982.247-25')).toBe('***.***.***-25');
    expect(maskCpf('52998224725')).toBe('***.***.***-25');
    expect(maskCpf('123')).toBe('[REDACTED]');
  });

  it('telefone mantém só os quatro últimos dígitos', () => {
    expect(maskPhone('+55 (11) 91234-5678')).toBe('***5678');
    expect(maskPhone('123')).toBe('[REDACTED]');
  });

  it('scrubText mascara e-mails e CPFs dentro de texto livre', () => {
    expect(scrubText('Unique constraint failed: ada@example.com, CPF 529.982.247-25')).toBe(
      'Unique constraint failed: a***@example.com, CPF ***.***.***-25',
    );
  });
});

describe('logger com mascaramento', () => {
  it('mascara dados pessoais por nome de campo, em qualquer nível até 4', () => {
    const { logger, lines } = capture();
    logger.info({
      email: 'ada@example.com',
      user: { cpf: '52998224725', phone: '11912345678', address: { owner: { email: 'b@c.io' } } },
    });
    expect(lines()[0]).toMatchObject({
      email: 'a***@example.com',
      user: {
        cpf: '***.***.***-25',
        phone: '***5678',
        address: { owner: { email: 'b***@c.io' } },
      },
    });
  });

  it('remove segredos por inteiro', () => {
    const { logger, raw } = capture();
    logger.info({
      password: 'hunter2',
      body: { token: 'tok_abc', cardNumber: '4111111111111111' },
      req: { headers: { authorization: 'Bearer xyz', cookie: 'sid=123' } },
      res: { headers: { 'set-cookie': 'sid=123' } },
    });
    for (const secret of ['hunter2', 'tok_abc', '4111111111111111', 'Bearer xyz', 'sid=123']) {
      expect(raw()).not.toContain(secret);
    }
  });

  it('mascara e-mail e CPF que aparecem em mensagens e em erros', () => {
    const { logger, raw } = capture();
    logger.info('login de ada@example.com');
    logger.error({ err: new Error('duplicado: ada@example.com / 529.982.247-25') }, 'falhou');
    expect(raw()).not.toContain('ada@example.com');
    expect(raw()).not.toContain('529.982.247-25');
    expect(raw()).toContain('a***@example.com');
  });

  it('não mexe em campos que não são sensíveis', () => {
    const { logger, lines } = capture();
    logger.info({ orderId: 'ord_1', plan: 'PRO', amountCents: 8900 });
    expect(lines()[0]).toMatchObject({ orderId: 'ord_1', plan: 'PRO', amountCents: 8900 });
  });
});

import { describe, expect, it } from 'vitest';
import { InvalidEnvError, parseEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://caffio:segredo@localhost:5432/caffio',
  REDIS_URL: 'redis://localhost:6379',
  TOTP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  SMTP_URL: 'smtp://localhost:1025',
};

describe('parseEnv', () => {
  it('aplica os padrões de desenvolvimento', () => {
    expect(parseEnv(valid)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
      WEB_ORIGIN: 'http://localhost:5173',
      TRUST_PROXY: 0,
    });
  });

  it('converte números vindos como texto', () => {
    expect(parseEnv({ ...valid, PORT: '8080', TRUST_PROXY: '1' })).toMatchObject({
      PORT: 8080,
      TRUST_PROXY: 1,
    });
  });

  it('falha listando todas as variáveis com problema', () => {
    expect(() => parseEnv({ REDIS_URL: 'http://localhost', PORT: '0' })).toThrow(InvalidEnvError);
    try {
      parseEnv({ REDIS_URL: 'http://localhost', PORT: '0' });
    } catch (error) {
      const names = (error as InvalidEnvError).problems.map((p) => p.split(':')[0]);
      expect(names.sort()).toEqual([
        'DATABASE_URL',
        'PORT',
        'REDIS_URL',
        'SMTP_URL',
        'TOTP_ENCRYPTION_KEY',
      ]);
    }
  });

  it('recusa chave de cifra com tamanho errado', () => {
    expect(() => parseEnv({ ...valid, TOTP_ENCRYPTION_KEY: 'Y3VydGE=' })).toThrow(InvalidEnvError);
  });

  it('nunca inclui o valor da variável na mensagem de erro', () => {
    try {
      parseEnv({ ...valid, DATABASE_URL: 'mysql://root:senha-supersecreta@db/x' });
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).not.toContain('senha-supersecreta');
    }
  });
});

import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { recoveryCodeSchema, authTokenSchema } from '@caffio/shared';
import {
  decrypt,
  encrypt,
  generateRecoveryCode,
  randomToken,
  safeEqual,
  sha256,
} from './crypto.js';

describe('crypto de autenticação', () => {
  it('tokens e códigos de recuperação saem no formato que os schemas aceitam', () => {
    expect(authTokenSchema.safeParse(randomToken()).success).toBe(true);
    for (let i = 0; i < 50; i += 1) {
      expect(recoveryCodeSchema.safeParse(generateRecoveryCode()).success).toBe(true);
    }
    expect(randomToken()).not.toBe(randomToken());
  });

  it('sha256 é determinístico e não devolve o valor original', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('safeEqual compara sem estourar com tamanhos diferentes', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });

  it('cifra e decifra, com IV novo a cada vez', () => {
    const key = randomBytes(32);
    const a = encrypt('JBSWY3DPEHPK3PXP', key);
    expect(a).not.toContain('JBSWY3DPEHPK3PXP');
    expect(encrypt('JBSWY3DPEHPK3PXP', key)).not.toBe(a);
    expect(decrypt(a, key)).toBe('JBSWY3DPEHPK3PXP');
  });

  it('recusa chave errada e conteúdo adulterado', () => {
    const key = randomBytes(32);
    const payload = encrypt('segredo', key);
    expect(() => decrypt(payload, randomBytes(32))).toThrow();
    const parts = payload.split('.');
    parts[3] = Buffer.from('outro').toString('base64url');
    expect(() => decrypt(parts.join('.'), key)).toThrow();
    expect(() => decrypt('lixo', key)).toThrow();
  });
});

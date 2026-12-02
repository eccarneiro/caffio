import { describe, expect, it } from 'vitest';
import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  otpauthUrl,
  totpAt,
  verifyTotp,
} from './totp.js';

// Segredo dos vetores de teste da RFC 6238 (SHA-1): ASCII "12345678901234567890".
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));

describe('base32', () => {
  it('bate com os vetores da RFC 4648', () => {
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    expect(base32Encode(Buffer.from('fo'))).toBe('MZXQ');
    expect(base32Decode('MZXW6YTBOI').toString()).toBe('foobar');
    expect(base32Decode('mzxq====').toString()).toBe('fo');
  });

  it('rejeita caracteres fora do alfabeto', () => {
    expect(() => base32Decode('MZXW1')).toThrow();
  });
});

describe('TOTP', () => {
  it('bate com os vetores da RFC 6238 (últimos 6 dígitos)', () => {
    const vectors: [number, string][] = [
      [59, '287082'],
      [1111111109, '081804'],
      [1111111111, '050471'],
      [1234567890, '005924'],
      [2000000000, '279037'],
      [20000000000, '353130'],
    ];
    for (const [seconds, code] of vectors) {
      expect(totpAt(RFC_SECRET, Math.floor(seconds / 30))).toBe(code);
    }
  });

  it('aceita o passo atual e um de tolerância para cada lado', () => {
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30_000);
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step), now)).toBe(step);
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step - 1), now)).toBe(step - 1);
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step + 1), now)).toBe(step + 1);
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step - 2), now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step + 2), now)).toBeNull();
  });

  it('rejeita código errado ou com tamanho errado', () => {
    const now = 1_700_000_000_000;
    expect(verifyTotp(RFC_SECRET, '000000', now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, '12345', now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, '', now)).toBeNull();
  });

  it('gera segredos de 160 bits, diferentes a cada vez', () => {
    const a = generateTotpSecret();
    expect(a).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateTotpSecret()).not.toBe(a);
  });

  it('monta a URL otpauth com emissor e conta', () => {
    const url = otpauthUrl('ABC', 'ada@example.com', 'Caff.io');
    expect(url).toBe(
      'otpauth://totp/Caff.io%3Aada%40example.com?secret=ABC&issuer=Caff.io&algorithm=SHA1&digits=6&period=30',
    );
  });
});

import { describe, expect, it } from 'vitest';
import {
  authTokenSchema,
  emailSchema,
  passwordSchema,
  recoveryCodeSchema,
  totpCodeSchema,
  twoFactorVerifyRequestSchema,
} from './auth.js';

describe('schemas de autenticação', () => {
  it('normaliza o e-mail', () => {
    expect(emailSchema.parse('  Ada.Lovelace@Example.COM ')).toBe('ada.lovelace@example.com');
    expect(emailSchema.safeParse('sem-arroba').success).toBe(false);
    expect(emailSchema.safeParse(`${'a'.repeat(250)}@x.io`).success).toBe(false);
  });

  it('senha: só o comprimento importa', () => {
    expect(passwordSchema.safeParse('curta').success).toBe(false);
    expect(passwordSchema.safeParse('dez letras').success).toBe(true);
    expect(passwordSchema.safeParse('a'.repeat(129)).success).toBe(false);
  });

  it('token: exatamente 43 caracteres base64url', () => {
    expect(authTokenSchema.safeParse('A'.repeat(43)).success).toBe(true);
    expect(authTokenSchema.safeParse('A'.repeat(42)).success).toBe(false);
    expect(authTokenSchema.safeParse(`${'A'.repeat(42)}/`).success).toBe(false);
  });

  it('códigos de 2FA', () => {
    expect(totpCodeSchema.parse(' 012345 ')).toBe('012345');
    expect(totpCodeSchema.safeParse('12345').success).toBe(false);
    expect(recoveryCodeSchema.parse('ABCDE-FG234')).toBe('abcde-fg234');
    expect(recoveryCodeSchema.safeParse('abcde-fg189').success).toBe(false);
  });

  it('a verificação aceita código ou código de recuperação', () => {
    expect(twoFactorVerifyRequestSchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(twoFactorVerifyRequestSchema.safeParse({ recoveryCode: 'abcde-fg234' }).success).toBe(
      true,
    );
    expect(twoFactorVerifyRequestSchema.safeParse({}).success).toBe(false);
  });
});

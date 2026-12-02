import { z } from 'zod';
import { roleSchema } from './domain.js';
import { tasteProfileInputSchema } from './taste/api.js';

/** E-mail normalizado: sem espaços nas pontas e em minúsculas. É assim que ele é gravado. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Informe um e-mail válido.').max(254, 'E-mail longo demais.'));

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/** Regra de senha: só comprimento. Regras de composição pioram as senhas na prática. */
export const passwordSchema = z
  .string()
  .min(
    PASSWORD_MIN_LENGTH,
    `A senha precisa ter pelo menos ${String(PASSWORD_MIN_LENGTH)} caracteres.`,
  )
  .max(
    PASSWORD_MAX_LENGTH,
    `A senha pode ter no máximo ${String(PASSWORD_MAX_LENGTH)} caracteres.`,
  );

/** Token de uso único enviado por e-mail (verificação, link mágico, redefinição). */
export const authTokenSchema = z.string().regex(/^[\w-]{43}$/, 'Link inválido ou expirado.');

export const totpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'O código tem 6 dígitos.');

export const recoveryCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z2-7]{5}-[a-z2-7]{5}$/, 'Código de recuperação inválido.');

export const signupRequestSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  /** Perfil de paladar respondido antes do cadastro, para já nascer vinculado à conta. */
  taste: tasteProfileInputSchema.optional(),
});
export type SignupRequest = z.infer<typeof signupRequestSchema>;

export const loginRequestSchema = z.object({
  email: emailSchema,
  // No login não revelamos a regra de senha: qualquer texto não vazio é aceito e comparado.
  password: z.string().min(1, 'Informe a senha.').max(PASSWORD_MAX_LENGTH),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const emailOnlyRequestSchema = z.object({ email: emailSchema });
export type EmailOnlyRequest = z.infer<typeof emailOnlyRequestSchema>;

export const tokenRequestSchema = z.object({ token: authTokenSchema });
export type TokenRequest = z.infer<typeof tokenRequestSchema>;

export const resetPasswordRequestSchema = z.object({
  token: authTokenSchema,
  password: passwordSchema,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

export const changePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  newPassword: passwordSchema,
});
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

export const totpCodeRequestSchema = z.object({ code: totpCodeSchema });
export type TotpCodeRequest = z.infer<typeof totpCodeRequestSchema>;

/** Segunda etapa do login: código do app autenticador ou um código de recuperação. */
export const twoFactorVerifyRequestSchema = z.union([
  z.object({ code: totpCodeSchema }),
  z.object({ recoveryCode: recoveryCodeSchema }),
]);
export type TwoFactorVerifyRequest = z.infer<typeof twoFactorVerifyRequestSchema>;

export const twoFactorDisableRequestSchema = z.object({
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  code: totpCodeSchema,
});
export type TwoFactorDisableRequest = z.infer<typeof twoFactorDisableRequestSchema>;

/**
 * Situação do segundo fator na sessão atual:
 * - `OK`: sessão completa;
 * - `REQUIRED`: falta informar o código do autenticador;
 * - `SETUP_REQUIRED`: a conta é de equipe e ainda não configurou o 2FA.
 * Enquanto não for `OK`, só as rotas de 2FA, `me` e `logout` respondem.
 */
export const mfaStatusSchema = z.enum(['OK', 'REQUIRED', 'SETUP_REQUIRED']);
export type MfaStatus = z.infer<typeof mfaStatusSchema>;

export const sessionUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  role: roleSchema,
  emailVerified: z.boolean(),
  twoFactorEnabled: z.boolean(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

export const sessionResponseSchema = z.object({ user: sessionUserSchema, mfa: mfaStatusSchema });
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string() });
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;

export const messageResponseSchema = z.object({ message: z.string() });
export type MessageResponse = z.infer<typeof messageResponseSchema>;

export const twoFactorSetupResponseSchema = z.object({
  /** Segredo em base32, para digitar à mão no app autenticador. */
  secret: z.string(),
  /** URL `otpauth://` para virar QR code no front. */
  otpauthUrl: z.string(),
});
export type TwoFactorSetupResponse = z.infer<typeof twoFactorSetupResponseSchema>;

export const recoveryCodesResponseSchema = z.object({ recoveryCodes: z.array(z.string()) });
export type RecoveryCodesResponse = z.infer<typeof recoveryCodesResponseSchema>;

/** Nome do cabeçalho que carrega o token CSRF em toda requisição que altera estado. */
export const CSRF_HEADER = 'x-csrf-token';

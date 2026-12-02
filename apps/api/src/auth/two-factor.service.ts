import type { TwoFactorSetupResponse, TwoFactorVerifyRequest } from '@caffio/shared';
import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { AppError } from '../common/errors/app-error.js';
import { Errors } from '../common/errors/errors.js';
import { RateLimiter, type RateLimitRule } from '../common/rate-limit/rate-limiter.service.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../infra/prisma/prisma.service.js';
import { REDIS } from '../infra/redis/redis.module.js';
import { decrypt, encrypt, generateRecoveryCode, sha256 } from './crypto.js';
import { PasswordService } from './password.service.js';
import { generateTotpSecret, otpauthUrl, TOTP_STEP_SECONDS, verifyTotp } from './totp.js';

/** Cinco códigos errados bloqueiam novas tentativas por 5 minutos. */
export const TWO_FACTOR_FAILURES: RateLimitRule = {
  name: '2fa-fail',
  limit: 5,
  windowSeconds: 300,
};
const PENDING_SETUP_SECONDS = 600;
const RECOVERY_CODE_COUNT = 10;
const ISSUER = 'Caff.io';

@Injectable()
export class TwoFactorService {
  private readonly key: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly limiter: RateLimiter,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) env: Env,
  ) {
    this.key = Buffer.from(env.TOTP_ENCRYPTION_KEY, 'base64');
  }

  private pendingKey(userId: string): string {
    return `totp:pending:${userId}`;
  }

  /**
   * Confere o código e impede o reuso: cada passo de 30s só vale uma vez por usuário, então
   * um código visto por cima do ombro não serve de novo dentro da janela de tolerância.
   */
  private async checkCode(userId: string, secret: string, code: string): Promise<boolean> {
    const step = verifyTotp(secret, code, Date.now());
    if (step === null) return false;
    const lastKey = `totp:last:${userId}`;
    const last = Number((await this.redis.get(lastKey)) ?? -1);
    if (step <= last) return false;
    await this.redis.set(lastKey, step, 'EX', TOTP_STEP_SECONDS * 4);
    return true;
  }

  private async guardAttempts<T>(userId: string, attempt: () => Promise<T | false>): Promise<T> {
    await this.limiter.assertNotBlocked(TWO_FACTOR_FAILURES, userId);
    const result = await attempt();
    if (result === false) {
      await this.limiter.recordFailure(TWO_FACTOR_FAILURES, userId);
      throw Errors.invalidTwoFactorCode();
    }
    await this.limiter.reset(TWO_FACTOR_FAILURES, userId);
    return result;
  }

  /** Gera um segredo e o guarda por 10 minutos, até o usuário provar que o app está lendo. */
  async beginSetup(user: User): Promise<TwoFactorSetupResponse> {
    if (user.totpEnabledAt) {
      throw new AppError('CONFLICT', 409, 'A verificação em duas etapas já está ativa.');
    }
    const secret = generateTotpSecret();
    await this.redis.set(
      this.pendingKey(user.id),
      encrypt(secret, this.key),
      'EX',
      PENDING_SETUP_SECONDS,
    );
    return { secret, otpauthUrl: otpauthUrl(secret, user.email, ISSUER) };
  }

  /** Ativa o 2FA e devolve os códigos de recuperação, mostrados só esta vez. */
  async enable(user: User, code: string): Promise<string[]> {
    const pending = await this.redis.get(this.pendingKey(user.id));
    if (pending === null || user.totpEnabledAt) {
      throw new AppError('CONFLICT', 409, 'Comece a configuração de novo.');
    }
    const secret = decrypt(pending, this.key);
    await this.guardAttempts(user.id, () => this.checkCode(user.id, secret, code));

    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { totpSecretEnc: encrypt(secret, this.key), totpEnabledAt: new Date() },
      }),
      this.prisma.recoveryCode.deleteMany({ where: { userId: user.id } }),
      this.prisma.recoveryCode.createMany({
        data: recoveryCodes.map((value) => ({ userId: user.id, codeHash: sha256(value) })),
      }),
    ]);
    await this.redis.del(this.pendingKey(user.id));
    return recoveryCodes;
  }

  /** Segunda etapa do login: código do autenticador ou um código de recuperação. */
  async verify(user: User, input: TwoFactorVerifyRequest): Promise<void> {
    const { totpSecretEnc } = user;
    if (!user.totpEnabledAt || !totpSecretEnc) {
      throw new AppError('CONFLICT', 409, 'A verificação em duas etapas não está ativa.');
    }
    await this.guardAttempts(user.id, async () => {
      if ('code' in input) {
        return this.checkCode(user.id, decrypt(totpSecretEnc, this.key), input.code);
      }
      // UPDATE condicional: cada código de recuperação só passa uma vez.
      const { count } = await this.prisma.recoveryCode.updateMany({
        where: { userId: user.id, codeHash: sha256(input.recoveryCode), usedAt: null },
        data: { usedAt: new Date() },
      });
      return count === 1;
    });
  }

  /** Só clientes podem desligar o 2FA; para a equipe ele é obrigatório. */
  async disable(user: User, password: string, code: string): Promise<void> {
    if (user.role !== 'CLIENTE') throw Errors.forbidden();
    const { totpSecretEnc } = user;
    if (!user.totpEnabledAt || !totpSecretEnc) {
      throw new AppError('CONFLICT', 409, 'A verificação em duas etapas não está ativa.');
    }
    await this.guardAttempts(user.id, async () => {
      // A senha vem primeiro: com ela errada, o código nem é consumido.
      if (!(await this.passwords.verify(user.passwordHash, password))) return false;
      return this.checkCode(user.id, decrypt(totpSecretEnc, this.key), code);
    });
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { totpSecretEnc: null, totpEnabledAt: null },
      }),
      this.prisma.recoveryCode.deleteMany({ where: { userId: user.id } }),
    ]);
  }
}

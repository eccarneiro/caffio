import { Injectable } from '@nestjs/common';
import { Errors } from '../common/errors/errors.js';
import type { AuthTokenType } from '../generated/prisma/client.js';
import { PrismaService } from '../infra/prisma/prisma.service.js';
import { randomToken, sha256 } from './crypto.js';

const MINUTE = 60_000;
export const TOKEN_TTL_MS: Record<AuthTokenType, number> = {
  EMAIL_VERIFICATION: 24 * 60 * MINUTE,
  MAGIC_LINK: 15 * MINUTE,
  PASSWORD_RESET: 30 * MINUTE,
};

/** Tokens de uso único enviados por e-mail. */
@Injectable()
export class TokenService {
  constructor(private readonly prisma: PrismaService) {}

  /** Cria um token e invalida os anteriores do mesmo tipo: só o último link enviado vale. */
  async issue(userId: string, type: AuthTokenType): Promise<string> {
    const token = randomToken();
    await this.prisma.$transaction([
      this.prisma.authToken.deleteMany({ where: { userId, type } }),
      this.prisma.authToken.create({
        data: {
          userId,
          type,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + TOKEN_TTL_MS[type]),
        },
      }),
    ]);
    return token;
  }

  /**
   * Consome o token e devolve o dono. O UPDATE condicional é atômico: de duas requisições
   * simultâneas com o mesmo token, só uma passa.
   */
  async consume(token: string, type: AuthTokenType): Promise<string> {
    const tokenHash = sha256(token);
    const { count } = await this.prisma.authToken.updateMany({
      where: { tokenHash, type, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count !== 1) throw Errors.tokenInvalid();
    const row = await this.prisma.authToken.findUniqueOrThrow({ where: { tokenHash } });
    return row.userId;
  }

  async revokeAll(userId: string): Promise<void> {
    await this.prisma.authToken.deleteMany({ where: { userId } });
  }
}

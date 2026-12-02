import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { z } from 'zod';
import { REDIS } from '../infra/redis/redis.module.js';
import { randomToken, sha256 } from './crypto.js';

/** Sem uso por 7 dias, a sessão expira. */
export const SESSION_IDLE_SECONDS = 7 * 24 * 3600;
/** Mesmo em uso, a sessão dura no máximo 30 dias. */
export const SESSION_ABSOLUTE_SECONDS = 30 * 24 * 3600;

const sessionSchema = z.object({
  userId: z.string(),
  /** O segundo fator já foi conferido nesta sessão. */
  mfa: z.boolean(),
  createdAt: z.number(),
});
export type SessionData = z.infer<typeof sessionSchema>;

/**
 * Sessões no Redis. O cookie carrega um ID opaco de 256 bits; no Redis fica só o hash dele,
 * então um vazamento do Redis não entrega sessões utilizáveis.
 */
@Injectable()
export class SessionService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  private key(sessionId: string): string {
    return `sess:${sha256(sessionId)}`;
  }

  private userKey(userId: string): string {
    return `user_sess:${userId}`;
  }

  async create(userId: string, options: { mfa: boolean }): Promise<string> {
    const sessionId = randomToken();
    const data: SessionData = { userId, mfa: options.mfa, createdAt: Date.now() };
    await this.redis
      .multi()
      .set(this.key(sessionId), JSON.stringify(data), 'EX', SESSION_IDLE_SECONDS)
      .sadd(this.userKey(userId), this.key(sessionId))
      .expire(this.userKey(userId), SESSION_ABSOLUTE_SECONDS)
      .exec();
    return sessionId;
  }

  /** Lê a sessão e renova o prazo de inatividade, respeitando o prazo máximo. */
  async get(sessionId: string): Promise<SessionData | null> {
    const key = this.key(sessionId);
    const raw = await this.redis.get(key);
    if (raw === null) return null;
    const parsed = sessionSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;

    const remaining =
      SESSION_ABSOLUTE_SECONDS - Math.floor((Date.now() - parsed.data.createdAt) / 1000);
    if (remaining <= 0) {
      await this.destroy(sessionId);
      return null;
    }
    await this.redis.expire(key, Math.min(SESSION_IDLE_SECONDS, remaining));
    return parsed.data;
  }

  /**
   * Troca o ID da sessão ao mudar o nível de autenticação (2FA concluído).
   * Um ID novo impede que alguém que tenha visto o antigo herde a sessão elevada.
   */
  async rotate(sessionId: string, userId: string, options: { mfa: boolean }): Promise<string> {
    await this.destroy(sessionId);
    return this.create(userId, options);
  }

  async destroy(sessionId: string): Promise<void> {
    const key = this.key(sessionId);
    const raw = await this.redis.get(key);
    const parsed = raw === null ? null : sessionSchema.safeParse(JSON.parse(raw));
    const pipeline = this.redis.multi().del(key);
    if (parsed?.success) pipeline.srem(this.userKey(parsed.data.userId), key);
    await pipeline.exec();
  }

  /** Encerra todas as sessões do usuário, opcionalmente mantendo a atual. */
  async destroyAllForUser(userId: string, options: { except?: string } = {}): Promise<void> {
    const keep = options.except === undefined ? undefined : this.key(options.except);
    const keys = (await this.redis.smembers(this.userKey(userId))).filter((key) => key !== keep);
    if (keys.length === 0) return;
    await this.redis
      .multi()
      .del(...keys)
      .srem(this.userKey(userId), ...keys)
      .exec();
  }
}

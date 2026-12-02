import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS } from '../../infra/redis/redis.module.js';
import { Errors } from '../errors/errors.js';

export interface RateLimitRule {
  /** Nome estável da regra; entra na chave do Redis. */
  name: string;
  limit: number;
  windowSeconds: number;
}

// Incrementa e define a expiração no mesmo passo, para a janela nunca ficar sem prazo.
const HIT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { n, redis.call('TTL', KEYS[1]) }
`;

/** Limite por janela fixa, com contadores no Redis (vale para todas as instâncias da API). */
@Injectable()
export class RateLimiter {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  private key(rule: RateLimitRule, subject: string): string {
    return `rl:${rule.name}:${subject}`;
  }

  /** Conta um uso e lança 429 se passar do limite. */
  async consume(rule: RateLimitRule, subject: string): Promise<void> {
    const [count, ttl] = (await this.redis.eval(
      HIT,
      1,
      this.key(rule, subject),
      rule.windowSeconds,
    )) as [number, number];
    if (count > rule.limit) throw Errors.rateLimited(ttl);
  }

  /** Lança 429 se o limite já foi atingido, sem contar um uso novo. Para contadores de falha. */
  async assertNotBlocked(rule: RateLimitRule, subject: string): Promise<void> {
    const key = this.key(rule, subject);
    const count = Number((await this.redis.get(key)) ?? 0);
    if (count >= rule.limit) throw Errors.rateLimited(await this.redis.ttl(key));
  }

  /** Registra uma falha, sem lançar. */
  async recordFailure(rule: RateLimitRule, subject: string): Promise<void> {
    await this.redis.eval(HIT, 1, this.key(rule, subject), rule.windowSeconds);
  }

  async reset(rule: RateLimitRule, subject: string): Promise<void> {
    await this.redis.del(this.key(rule, subject));
  }
}

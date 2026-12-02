import { type CanActivate, type ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { type RateLimitRule, RateLimiter } from './rate-limiter.service.js';

const RATE_LIMIT = 'rate-limit';

/** Limita a rota por IP do cliente. Limites por conta ficam dentro dos serviços. */
export const RateLimit = (rule: RateLimitRule) => SetMetadata(RATE_LIMIT, rule);

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RateLimiter,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.get<RateLimitRule | undefined>(RATE_LIMIT, context.getHandler());
    if (!rule) return true;
    const req = context.switchToHttp().getRequest<Request>();
    await this.limiter.consume(rule, `ip:${req.ip ?? 'desconhecido'}`);
    return true;
  }
}

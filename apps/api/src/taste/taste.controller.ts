import {
  type SavedTasteProfile,
  type TasteExclusionsRequest,
  tasteExclusionsRequestSchema,
  type TasteProfileInput,
  tasteProfileInputSchema,
  type TasteProfileResponse,
} from '@caffio/shared';
import { Body, Controller, Get, Put } from '@nestjs/common';
import type { AuthContext } from '../auth/auth.types.js';
import { Auth } from '../auth/decorators.js';
import { RateLimit } from '../common/rate-limit/rate-limit.guard.js';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe.js';
import { TasteService } from './taste.service.js';

const WRITES = { limit: 30, windowSeconds: 5 * 60 } as const;

/** Perfil de paladar de quem está logado. Não há parâmetro de usuário: cada um só vê o seu. */
@Controller('taste-profile')
export class TasteController {
  constructor(private readonly taste: TasteService) {}

  @Get()
  get(@Auth() auth: AuthContext): Promise<TasteProfileResponse> {
    return this.taste.get(auth.user.id);
  }

  @RateLimit({ name: 'taste-save', ...WRITES })
  @Put()
  save(
    @Auth() auth: AuthContext,
    @Body(new ZodValidationPipe(tasteProfileInputSchema)) body: TasteProfileInput,
  ): Promise<SavedTasteProfile> {
    return this.taste.save(auth.user.id, body);
  }

  @RateLimit({ name: 'taste-exclusions', ...WRITES })
  @Put('exclusions')
  async setExclusions(
    @Auth() auth: AuthContext,
    @Body(new ZodValidationPipe(tasteExclusionsRequestSchema)) body: TasteExclusionsRequest,
  ): Promise<TasteExclusionsRequest> {
    return { exclusions: await this.taste.setExclusions(auth.user.id, body.exclusions) };
  }
}

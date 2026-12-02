import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter.js';
import { CoreModule } from './core.module.js';
import { HealthModule } from './health/health.module.js';
import { TasteModule } from './taste/taste.module.js';

/** Processo HTTP. */
@Module({
  imports: [CoreModule, AuthModule, HealthModule, TasteModule],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}

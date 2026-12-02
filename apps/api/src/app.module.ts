import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter.js';
import { CoreModule } from './core.module.js';
import { HealthModule } from './health/health.module.js';

/** Processo HTTP. */
@Module({
  imports: [CoreModule, HealthModule],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}

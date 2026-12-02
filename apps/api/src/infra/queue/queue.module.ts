import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { EMAIL_QUEUE } from '../../email/email.types.js';

/** Fila de manutenção. As filas de WhatsApp, cobrança e rastreio entram nas fases seguintes. */
export const SYSTEM_QUEUE = 'system';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        connection: { url: env.REDIS_URL },
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { age: 24 * 3600, count: 1_000 },
          removeOnFail: { age: 7 * 24 * 3600 },
        },
      }),
    }),
    BullModule.registerQueue({ name: SYSTEM_QUEUE }, { name: EMAIL_QUEUE }),
  ],
  exports: [BullModule],
})
export class QueueModule {}

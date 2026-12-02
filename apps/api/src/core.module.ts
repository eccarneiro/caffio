import { Module } from '@nestjs/common';
import { LoggerModule } from './common/logging/logger.module.js';
import { ConfigModule } from './config/config.module.js';
import { PrismaModule } from './infra/prisma/prisma.module.js';
import { RedisModule } from './infra/redis/redis.module.js';

/** Base comum aos dois processos (api e worker): config, logs, banco e Redis. */
@Module({
  imports: [ConfigModule, LoggerModule, PrismaModule, RedisModule],
})
export class CoreModule {}

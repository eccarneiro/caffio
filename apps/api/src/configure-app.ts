import { CSRF_HEADER } from '@caffio/shared';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

/** Configuração HTTP compartilhada entre o processo real e os testes de integração. */
export function configureApp(app: NestExpressApplication): void {
  const env = app.get<Env>(ENV);

  app.useLogger(app.get(Logger));
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['content-type', CSRF_HEADER],
  });
  // Os health checks ficam fora do prefixo para o orquestrador consultar direto.
  app.setGlobalPrefix('api', { exclude: ['health', 'health/live'] });
  app.enableShutdownHooks();
}

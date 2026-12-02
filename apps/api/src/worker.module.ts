import { Module } from '@nestjs/common';
import { CoreModule } from './core.module.js';
import { QueueModule } from './infra/queue/queue.module.js';
import { SystemProcessor } from './infra/queue/system.processor.js';

/** Processo das filas. Mesma imagem da API, sem servidor HTTP. */
@Module({
  imports: [CoreModule, QueueModule],
  providers: [SystemProcessor],
})
export class WorkerModule {}

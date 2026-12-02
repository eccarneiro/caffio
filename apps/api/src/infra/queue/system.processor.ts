import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { SYSTEM_QUEUE } from './queue.module.js';

export interface PingResult {
  pong: true;
  at: string;
}

/** Processa a fila de manutenção. O job `ping` existe para verificar o caminho fila → worker. */
@Processor(SYSTEM_QUEUE)
export class SystemProcessor extends WorkerHost {
  constructor(private readonly logger: PinoLogger) {
    super();
    this.logger.setContext(SystemProcessor.name);
  }

  process(job: Job): Promise<PingResult> {
    if (job.name !== 'ping') {
      return Promise.reject(new Error(`Job desconhecido na fila ${SYSTEM_QUEUE}: ${job.name}`));
    }
    this.logger.info({ jobId: job.id }, 'ping processado');
    return Promise.resolve({ pong: true, at: new Date().toISOString() });
  }
}

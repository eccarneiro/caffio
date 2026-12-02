import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { EMAIL_QUEUE, type EmailJob } from './email.types.js';

/** Lado produtor: a API só enfileira. Quem renderiza e envia é o worker. */
@Injectable()
export class EmailQueue {
  constructor(@InjectQueue(EMAIL_QUEUE) private readonly queue: Queue<EmailJob>) {}

  async enqueue(job: EmailJob): Promise<void> {
    await this.queue.add(job.template, job, {
      // O job carrega links com token: sai do Redis assim que é enviado.
      removeOnComplete: true,
      removeOnFail: { age: 3600 },
    });
  }
}

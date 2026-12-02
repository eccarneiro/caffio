import { Module } from '@nestjs/common';
import { QueueModule } from '../infra/queue/queue.module.js';
import { EmailQueue } from './email-queue.service.js';

/** Lado da API: enfileirar e-mails. O processor e o adapter SMTP entram só no worker. */
@Module({
  imports: [QueueModule],
  providers: [EmailQueue],
  exports: [EmailQueue],
})
export class EmailModule {}

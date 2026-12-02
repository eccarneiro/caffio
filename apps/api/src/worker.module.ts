import { Module } from '@nestjs/common';
import { CoreModule } from './core.module.js';
import { EmailProcessor } from './email/email.processor.js';
import { EMAIL_SENDER } from './email/email.types.js';
import { SmtpEmailSender } from './email/smtp-email-sender.js';
import { QueueModule } from './infra/queue/queue.module.js';
import { SystemProcessor } from './infra/queue/system.processor.js';

/** Processo das filas. Mesma imagem da API, sem servidor HTTP. */
@Module({
  imports: [CoreModule, QueueModule],
  providers: [
    SystemProcessor,
    EmailProcessor,
    { provide: EMAIL_SENDER, useClass: SmtpEmailSender },
  ],
})
export class WorkerModule {}

import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject } from '@nestjs/common';
import type { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { EMAIL_QUEUE, EMAIL_SENDER, type EmailSender, emailJobSchema } from './email.types.js';
import { renderEmail } from './render.js';

@Processor(EMAIL_QUEUE)
export class EmailProcessor extends WorkerHost {
  constructor(
    @Inject(EMAIL_SENDER) private readonly sender: EmailSender,
    private readonly logger: PinoLogger,
  ) {
    super();
    this.logger.setContext(EmailProcessor.name);
  }

  async process(job: Job): Promise<void> {
    const data = emailJobSchema.parse(job.data);
    await this.sender.send(await renderEmail(data));
    // O destinatário sai mascarado pelo logger; o link nunca é logado.
    this.logger.info({ jobId: job.id, template: data.template, email: data.to }, 'e-mail enviado');
  }
}

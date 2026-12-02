import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { EmailMessage, EmailSender } from './email.types.js';

/**
 * Adapter SMTP. Serve para o Mailpit em desenvolvimento e para Resend ou Amazon SES em
 * produção, que aceitam SMTP: trocar de provedor é trocar a SMTP_URL.
 */
@Injectable()
export class SmtpEmailSender implements EmailSender, OnModuleDestroy {
  private readonly transport: Transporter;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.transport = createTransport(env.SMTP_URL);
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.env.EMAIL_FROM, ...message });
  }

  onModuleDestroy(): void {
    this.transport.close();
  }
}

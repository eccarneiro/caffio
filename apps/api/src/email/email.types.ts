import { z } from 'zod';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Porta de saída de e-mail. O adapter padrão fala SMTP; os testes usam um em memória. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
export const EMAIL_QUEUE = 'email';

const to = z.email();
const url = z.url();

/** Cada e-mail transacional é um job: o nome do template e os dados que ele precisa. */
export const emailJobSchema = z.discriminatedUnion('template', [
  z.object({ template: z.literal('verify-email'), to, url }),
  z.object({ template: z.literal('magic-link'), to, url }),
  z.object({ template: z.literal('password-reset'), to, url }),
  z.object({ template: z.literal('account-exists'), to, loginUrl: url, resetUrl: url }),
  z.object({ template: z.literal('password-changed'), to, resetUrl: url }),
]);
export type EmailJob = z.infer<typeof emailJobSchema>;

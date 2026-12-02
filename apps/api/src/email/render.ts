import { render } from '@react-email/render';
import type { EmailJob, EmailMessage } from './email.types.js';
import { template } from './templates/index.js';

/** Renderiza o job em HTML e em texto puro (para clientes sem HTML e filtros de spam). */
export async function renderEmail(job: EmailJob): Promise<EmailMessage> {
  const { subject, body } = template(job);
  const [html, text] = await Promise.all([render(body), render(body, { plainText: true })]);
  return { to: job.to, subject, html, text };
}

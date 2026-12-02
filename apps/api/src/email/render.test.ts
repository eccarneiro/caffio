import { describe, expect, it } from 'vitest';
import type { EmailJob } from './email.types.js';
import { renderEmail } from './render.js';

const url = 'https://app.caff.io/auth/link#token=abc';
const jobs: EmailJob[] = [
  { template: 'verify-email', to: 'ada@example.com', url },
  { template: 'magic-link', to: 'ada@example.com', url },
  { template: 'password-reset', to: 'ada@example.com', url },
  {
    template: 'account-exists',
    to: 'ada@example.com',
    loginUrl: 'https://app.caff.io/entrar',
    resetUrl: url,
  },
  { template: 'password-changed', to: 'ada@example.com', resetUrl: url },
];

describe('renderEmail', () => {
  it.each(jobs)('renderiza $template em HTML e texto, com o link', async (job) => {
    const message = await renderEmail(job);
    expect(message.to).toBe('ada@example.com');
    expect(message.subject).toContain('Caff.io');
    expect(message.html).toContain('lang="pt-BR"');
    const link = 'url' in job ? job.url : job.resetUrl;
    expect(message.html).toContain(link.replace('#', '#'));
    expect(message.text).toContain(link);
    expect(message.text).not.toContain('<');
  });

  it('usa as cores da marca', async () => {
    const { html } = await renderEmail({ template: 'magic-link', to: 'ada@example.com', url });
    expect(html).toContain('#C4F82A');
    expect(html).toContain('#07080A');
  });
});

import type { ReactElement } from 'react';
import type { EmailJob } from '../email.types.js';
import { Action, Layout, Note, Paragraph } from './layout.js';

interface Template {
  subject: string;
  body: ReactElement;
}

/** Monta assunto e corpo de cada e-mail transacional. Textos em pt-BR, no tom da marca. */
export function template(job: EmailJob): Template {
  switch (job.template) {
    case 'verify-email':
      return {
        subject: 'Confirme seu e-mail na Caff.io',
        body: (
          <Layout preview="Falta um clique para ativar sua conta." title="Confirme seu e-mail">
            <Paragraph>
              Falta um clique para ativar sua conta. Depois dele, você já entra direto.
            </Paragraph>
            <Action href={job.url} label="Confirmar e-mail" />
            <Note>O link vale por 24 horas e só funciona uma vez.</Note>
          </Layout>
        ),
      };
    case 'magic-link':
      return {
        subject: 'Seu link de acesso à Caff.io',
        body: (
          <Layout preview="Entre sem digitar a senha." title="Seu link de acesso">
            <Paragraph>Use o botão abaixo para entrar na sua conta, sem senha.</Paragraph>
            <Action href={job.url} label="Entrar na Caff.io" />
            <Note>O link vale por 15 minutos e só funciona uma vez.</Note>
          </Layout>
        ),
      };
    case 'password-reset':
      return {
        subject: 'Redefina sua senha da Caff.io',
        body: (
          <Layout preview="Crie uma senha nova para sua conta." title="Redefinir senha">
            <Paragraph>
              Recebemos um pedido para trocar a senha desta conta. Use o botão abaixo para criar uma
              nova.
            </Paragraph>
            <Action href={job.url} label="Criar nova senha" />
            <Note>
              O link vale por 30 minutos e só funciona uma vez. Ao trocar a senha, todas as sessões
              abertas são encerradas.
            </Note>
          </Layout>
        ),
      };
    case 'account-exists':
      return {
        subject: 'Você já tem conta na Caff.io',
        body: (
          <Layout preview="Este e-mail já está cadastrado." title="Você já tem conta">
            <Paragraph>
              Alguém tentou criar uma conta com este e-mail, mas ele já está cadastrado. Se foi
              você, é só entrar.
            </Paragraph>
            <Action href={job.loginUrl} label="Entrar" />
            <Paragraph>Esqueceu a senha? Dá para criar outra:</Paragraph>
            <Note>{job.resetUrl}</Note>
          </Layout>
        ),
      };
    case 'password-changed':
      return {
        subject: 'Sua senha da Caff.io foi alterada',
        body: (
          <Layout preview="Aviso de segurança da sua conta." title="Senha alterada">
            <Paragraph>
              A senha da sua conta acabou de ser alterada e as outras sessões foram encerradas.
            </Paragraph>
            <Paragraph>Se não foi você, redefina a senha agora:</Paragraph>
            <Action href={job.resetUrl} label="Redefinir senha" />
          </Layout>
        ),
      };
  }
}

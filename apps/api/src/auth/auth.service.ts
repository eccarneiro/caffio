import { type TasteProfileInput, tokenLink, webRoutes } from '@caffio/shared';
import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../common/errors/app-error.js';
import { Errors } from '../common/errors/errors.js';
import { RateLimiter, type RateLimitRule } from '../common/rate-limit/rate-limiter.service.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { EmailQueue } from '../email/email-queue.service.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../infra/prisma/prisma.service.js';
import { TasteService } from '../taste/taste.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';
import { TokenService } from './token.service.js';

/** Dez senhas erradas para o mesmo e-mail bloqueiam novas tentativas por 15 minutos. */
export const LOGIN_FAILURES: RateLimitRule = { name: 'login-fail', limit: 10, windowSeconds: 900 };
/** No máximo três e-mails de cada tipo por endereço a cada 15 minutos. */
export const EMAILS_PER_ADDRESS: RateLimitRule = {
  name: 'auth-email',
  limit: 3,
  windowSeconds: 900,
};

export interface LoginResult {
  user: User;
  sessionId: string;
}

/**
 * Fluxos de conta. Regra geral: nenhuma resposta revela se um e-mail tem cadastro.
 * Cadastro, link mágico e "esqueci a senha" respondem sempre igual, e a diferença só
 * aparece na caixa de entrada de quem é dono do endereço.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly tokens: TokenService,
    private readonly emails: EmailQueue,
    private readonly limiter: RateLimiter,
    private readonly taste: TasteService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private link(path: string, token: string): string {
    return tokenLink(this.env.WEB_ORIGIN, path, token);
  }

  private get resetUrl(): string {
    return this.env.WEB_ORIGIN + webRoutes.forgotPassword;
  }

  /** O login por senha ou link nunca conclui o segundo fator: a sessão nasce com `mfa: false`. */
  private async startSession(user: User): Promise<LoginResult> {
    return { user, sessionId: await this.sessions.create(user.id, { mfa: false }) };
  }

  private async sendVerification(user: User): Promise<void> {
    const token = await this.tokens.issue(user.id, 'EMAIL_VERIFICATION');
    await this.emails.enqueue({
      template: 'verify-email',
      to: user.email,
      url: this.link(webRoutes.verifyEmail, token),
    });
  }

  /**
   * Cadastro. A conta só passa a valer depois da confirmação por e-mail, e enquanto isso um
   * novo cadastro com o mesmo endereço substitui a senha: quem confirma é sempre o dono da
   * caixa de entrada, com a senha do último pedido. O perfil de paladar respondido antes do
   * cadastro segue a mesma regra: vale o do último pedido, e nada de pedidos anteriores sobra.
   * Se o e-mail já tem conta confirmada, o perfil enviado é descartado em silêncio.
   */
  async signup(email: string, password: string, taste?: TasteProfileInput): Promise<void> {
    // O hash vem antes da consulta para o tempo de resposta ser o mesmo nos dois caminhos.
    const passwordHash = await this.passwords.hash(password);
    await this.limiter.consume(EMAILS_PER_ADDRESS, `signup:${email}`);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing?.emailVerifiedAt) {
      await this.emails.enqueue({
        template: 'account-exists',
        to: email,
        loginUrl: this.env.WEB_ORIGIN + webRoutes.login,
        resetUrl: this.resetUrl,
      });
      return;
    }
    const user = await this.prisma.$transaction(async (tx) => {
      const account = await tx.user.upsert({
        where: { email },
        create: { email, passwordHash },
        update: { passwordHash },
      });
      await this.taste.replaceOnSignup(tx, account.id, taste);
      return account;
    });
    await this.sendVerification(user);
  }

  async verifyEmail(token: string): Promise<LoginResult> {
    const userId = await this.tokens.consume(token, 'EMAIL_VERIFICATION');
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() },
    });
    return this.startSession(user);
  }

  async login(email: string, password: string): Promise<LoginResult> {
    await this.limiter.assertNotBlocked(LOGIN_FAILURES, email);

    const user = await this.prisma.user.findUnique({ where: { email } });
    const passwordOk = await this.passwords.verify(user?.passwordHash, password);
    if (!user || !passwordOk) {
      await this.limiter.recordFailure(LOGIN_FAILURES, email);
      throw Errors.invalidCredentials();
    }
    if (!user.emailVerifiedAt) {
      // Só chega aqui quem acertou a senha, então dizer que falta confirmar não revela nada.
      await this.limiter.consume(EMAILS_PER_ADDRESS, `verify:${email}`);
      await this.sendVerification(user);
      throw Errors.emailNotVerified();
    }
    await this.limiter.reset(LOGIN_FAILURES, email);
    return this.startSession(user);
  }

  async requestMagicLink(email: string): Promise<void> {
    await this.limiter.consume(EMAILS_PER_ADDRESS, `magic:${email}`);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    const token = await this.tokens.issue(user.id, 'MAGIC_LINK');
    await this.emails.enqueue({
      template: 'magic-link',
      to: email,
      url: this.link(webRoutes.magicLink, token),
    });
  }

  /** Abrir o link prova a posse do e-mail, então também o confirma. */
  async consumeMagicLink(token: string): Promise<LoginResult> {
    const userId = await this.tokens.consume(token, 'MAGIC_LINK');
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() },
    });
    // Um e-mail de confirmação antigo perde a função.
    return this.startSession(user);
  }

  async requestPasswordReset(email: string): Promise<void> {
    await this.limiter.consume(EMAILS_PER_ADDRESS, `reset:${email}`);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    const token = await this.tokens.issue(user.id, 'PASSWORD_RESET');
    await this.emails.enqueue({
      template: 'password-reset',
      to: email,
      url: this.link(webRoutes.resetPassword, token),
    });
  }

  /** Troca a senha e derruba todas as sessões e links pendentes. Não faz login. */
  async resetPassword(token: string, password: string): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    const userId = await this.tokens.consume(token, 'PASSWORD_RESET');
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, emailVerifiedAt: new Date() },
    });
    await this.afterPasswordChange(user);
    await this.limiter.reset(LOGIN_FAILURES, user.email);
  }

  async changePassword(
    user: User,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    if (!(await this.passwords.verify(user.passwordHash, currentPassword))) {
      throw new AppError('VALIDATION_ERROR', 400, 'Dados inválidos.', [
        { path: 'currentPassword', message: 'Senha atual incorreta.' },
      ]);
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await this.passwords.hash(newPassword) },
    });
    await this.afterPasswordChange(user, sessionId);
  }

  private async afterPasswordChange(user: User, keepSessionId?: string): Promise<void> {
    await this.sessions.destroyAllForUser(
      user.id,
      keepSessionId === undefined ? {} : { except: keepSessionId },
    );
    await this.tokens.revokeAll(user.id);
    await this.emails.enqueue({
      template: 'password-changed',
      to: user.email,
      resetUrl: this.resetUrl,
    });
  }

  logout(sessionId: string): Promise<void> {
    return this.sessions.destroy(sessionId);
  }

  logoutEverywhere(userId: string): Promise<void> {
    return this.sessions.destroyAllForUser(userId);
  }
}

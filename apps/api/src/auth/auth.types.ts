import type { MfaStatus, SessionResponse, SessionUser } from '@caffio/shared';
import type { User } from '../generated/prisma/client.js';
import type { SessionData } from './session.service.js';

/** O que os guards anexam à requisição autenticada. */
export interface AuthContext {
  user: User;
  sessionId: string;
  mfa: MfaStatus;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- é assim que o Express expõe o tipo
  namespace Express {
    interface Request {
      id?: string;
      auth?: AuthContext;
    }
  }
}

/**
 * Regra do segundo fator: quem ativou o 2FA precisa informá-lo em toda sessão, e contas de
 * equipe (OPERADOR e ADMIN) são obrigadas a ativá-lo antes de qualquer outra coisa.
 */
export function mfaStatus(user: User, session: Pick<SessionData, 'mfa'>): MfaStatus {
  if (user.totpEnabledAt !== null) return session.mfa ? 'OK' : 'REQUIRED';
  return user.role === 'CLIENTE' ? 'OK' : 'SETUP_REQUIRED';
}

export function toSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
    twoFactorEnabled: user.totpEnabledAt !== null,
  };
}

export function toSessionResponse(user: User, mfa: MfaStatus): SessionResponse {
  return { user: toSessionUser(user), mfa };
}

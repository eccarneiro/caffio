import { sessionResponseSchema, webRoutes } from '@caffio/shared';
import { useMutation } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useEnterSession } from '../auth/session';
import { useHashToken } from '../auth/use-hash-token';
import { AuthLayout } from '../layouts/AuthLayout';
import { api, errorMessage, isApiError } from '../lib/api';
import { Alert } from '../ui/Alert';

const KINDS = {
  verifyEmail: {
    endpoint: '/auth/verify-email',
    command: '$ caffio verify',
    working: 'Confirmando seu e-mail…',
    expired:
      'Este link de confirmação expirou ou já foi usado. Se a conta já foi confirmada, é só entrar. Se não, crie a conta de novo para receber outro link.',
  },
  magicLink: {
    endpoint: '/auth/magic-link/consume',
    command: '$ caffio login --link',
    working: 'Abrindo sua conta…',
    expired: 'Este link de acesso expirou ou já foi usado. Peça outro na tela de login.',
  },
} as const;

/** Destino dos links de confirmação de e-mail e de acesso: troca o token por uma sessão. */
export function TokenSignInPage({ kind }: { kind: keyof typeof KINDS }): ReactNode {
  const { endpoint, command, working, expired } = KINDS[kind];
  const token = useHashToken();
  const enter = useEnterSession();
  const { mutate, error } = useMutation({
    mutationFn: (value: string) => api.post(endpoint, { token: value }, sessionResponseSchema),
    onSuccess: enter,
  });

  // O token é de uso único: o modo estrito do React roda efeitos duas vezes em desenvolvimento,
  // e a segunda chamada invalidaria o link.
  const sent = useRef(false);
  useEffect(() => {
    if (token === null || sent.current) return;
    sent.current = true;
    mutate(token);
  }, [token, mutate]);

  const invalid = token === null || isApiError(error, 'TOKEN_INVALID');
  const failed = invalid || error !== null;

  return (
    <AuthLayout
      command={command}
      title={
        failed ? (
          <>
            Este link <em>não vale mais</em>.
          </>
        ) : (
          <>
            Só um <em>instante</em>.
          </>
        )
      }
      footer={<Link to={webRoutes.login}>Ir para o login</Link>}
    >
      {failed ? (
        <Alert tone="error">{invalid ? expired : errorMessage(error)}</Alert>
      ) : (
        <p className="working" role="status">
          <span className="spinner" aria-hidden="true" />
          {working}
        </p>
      )}
    </AuthLayout>
  );
}

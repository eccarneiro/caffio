import { sessionResponseSchema, twoFactorVerifyRequestSchema, webRoutes } from '@caffio/shared';
import { useMutation } from '@tanstack/react-query';
import { type SubmitEvent, type ReactNode, useState } from 'react';
import { Navigate } from 'react-router';
import { routeAfterAuth, useEnterSession, useFrom, useLogout, useSession } from '../auth/session';
import { AuthLayout } from '../layouts/AuthLayout';
import { api, errorMessage } from '../lib/api';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { FullPageSpinner } from '../ui/FullPage';
import { TextField } from '../ui/TextField';

/** Segunda etapa do login: código do app autenticador ou um código de recuperação. */
export function TwoFactorPage(): ReactNode {
  const session = useSession();
  const from = useFrom();
  const enter = useEnterSession();
  const logout = useLogout();

  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string>();

  const verify = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/2fa/verify', body, sessionResponseSchema),
    onSuccess: enter,
  });

  if (session.isPending) return <FullPageSpinner />;
  if (!session.data) return <Navigate to={webRoutes.login} replace />;
  if (session.data.mfa !== 'REQUIRED') {
    return <Navigate to={routeAfterAuth(session.data, from)} replace state={{ from }} />;
  }

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed = twoFactorVerifyRequestSchema.safeParse(
      useRecovery ? { recoveryCode: code } : { code },
    );
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    setFieldError(undefined);
    verify.mutate(parsed.data);
  };

  return (
    <AuthLayout
      command="$ caffio login --2fa"
      title={
        <>
          Confirme que é <em>você</em>.
        </>
      }
      lead={
        useRecovery
          ? 'Digite um dos códigos de recuperação que você guardou. Cada um funciona uma única vez.'
          : 'Digite o código de 6 dígitos do seu app autenticador.'
      }
      footer={
        <button
          type="button"
          className="link"
          onClick={() => {
            logout.mutate();
          }}
        >
          Sair e entrar com outra conta
        </button>
      }
    >
      <form onSubmit={submit} noValidate>
        {verify.error && <Alert tone="error">{errorMessage(verify.error)}</Alert>}
        {useRecovery ? (
          <TextField
            key="recovery"
            label="Código de recuperação"
            name="recoveryCode"
            mono
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="xxxxx-xxxxx"
            value={code}
            error={fieldError}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
        ) : (
          <TextField
            key="totp"
            label="Código do autenticador"
            name="code"
            mono
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            error={fieldError}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, ''));
            }}
          />
        )}
        <Button type="submit" busy={verify.isPending}>
          Verificar
        </Button>
        <div className="form-links">
          <button
            type="button"
            className="link"
            onClick={() => {
              setUseRecovery(!useRecovery);
              setCode('');
              setFieldError(undefined);
              verify.reset();
            }}
          >
            {useRecovery
              ? 'Usar o app autenticador'
              : 'Perdi o acesso ao app: usar código de recuperação'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}

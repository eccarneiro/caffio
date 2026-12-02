import {
  homeRouteFor,
  recoveryCodesResponseSchema,
  totpCodeSchema,
  twoFactorSetupResponseSchema,
  webRoutes,
} from '@caffio/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useFrom, useLogout, useSession } from '../auth/session';
import { AuthLayout } from '../layouts/AuthLayout';
import { api, errorMessage } from '../lib/api';
import { sessionKey } from '../lib/query-client';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { FullPageSpinner } from '../ui/FullPage';
import { QrCode } from '../ui/QrCode';
import { TextField } from '../ui/TextField';

/**
 * Ativação do 2FA. Para a equipe é uma etapa obrigatória do primeiro login;
 * para o cliente é opcional e começa na tela de segurança.
 */
export function TwoFactorSetupPage(): ReactNode {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const from = useFrom();
  const logout = useLogout();

  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [copied, setCopied] = useState(false);

  const setup = useMutation({
    mutationFn: () => api.post('/auth/2fa/setup', undefined, twoFactorSetupResponseSchema),
  });
  const enable = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/2fa/enable', body, recoveryCodesResponseSchema),
  });

  const user = session.data?.user;
  const mfa = session.data?.mfa;
  const canSetup = user !== undefined && mfa !== 'REQUIRED' && !user.twoFactorEnabled;

  // Cada chamada gera um segredo novo: precisa acontecer uma vez só, mesmo no modo estrito.
  const started = useRef(false);
  const { mutate: beginSetup } = setup;
  useEffect(() => {
    if (!canSetup || started.current) return;
    started.current = true;
    beginSetup();
  }, [canSetup, beginSetup]);

  if (session.isPending) return <FullPageSpinner />;
  if (!session.data || !user) return <Navigate to={webRoutes.login} replace />;

  const finish = (): void => {
    // A ativação trocou o ID da sessão e concluiu o segundo fator: relê o estado antes de seguir.
    void queryClient.invalidateQueries({ queryKey: sessionKey }).then(() => {
      void navigate(from ?? homeRouteFor(user.role), { replace: true });
    });
  };

  if (enable.isSuccess) {
    const codes = enable.data.recoveryCodes;
    return (
      <AuthLayout
        command="$ caffio 2fa --recovery-codes"
        title={
          <>
            Guarde estes <em>códigos</em>.
          </>
        }
        lead="Se você perder o celular, cada código abaixo entra na conta uma única vez. Eles não serão mostrados de novo."
      >
        <ul className="codes mono" aria-label="Códigos de recuperação">
          {codes.map((value) => (
            <li key={value}>{value}</li>
          ))}
        </ul>
        <Button
          variant="ghost"
          onClick={() => {
            void navigator.clipboard.writeText(codes.join('\n')).then(() => {
              setCopied(true);
            });
          }}
        >
          {copied ? 'Copiado' : 'Copiar códigos'}
        </Button>
        <Button onClick={finish}>Já guardei, continuar</Button>
      </AuthLayout>
    );
  }

  if (mfa === 'REQUIRED') return <Navigate to={webRoutes.twoFactor} replace state={{ from }} />;
  if (user.twoFactorEnabled) return <Navigate to={webRoutes.accountSecurity} replace />;

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed = totpCodeSchema.safeParse(code);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    setFieldError(undefined);
    enable.mutate({ code: parsed.data });
  };

  const required = mfa === 'SETUP_REQUIRED';

  return (
    <AuthLayout
      command="$ caffio 2fa --enable"
      title={
        <>
          Ative a verificação em <em>duas etapas</em>.
        </>
      }
      lead={
        required
          ? 'Contas da equipe só entram com 2FA. Leva um minuto.'
          : 'Além da senha, o login passa a pedir um código do seu celular.'
      }
      footer={
        required ? (
          <button
            type="button"
            className="link"
            onClick={() => {
              logout.mutate();
            }}
          >
            Sair
          </button>
        ) : (
          <button
            type="button"
            className="link"
            onClick={() => {
              void navigate(webRoutes.accountSecurity);
            }}
          >
            Agora não
          </button>
        )
      }
    >
      {setup.error && (
        <>
          <Alert tone="error">{errorMessage(setup.error)}</Alert>
          <Button
            variant="ghost"
            onClick={() => {
              setup.mutate();
            }}
          >
            Tentar de novo
          </Button>
        </>
      )}
      {setup.isPending && (
        <p className="working" role="status">
          <span className="spinner" aria-hidden="true" />
          Gerando seu segredo…
        </p>
      )}
      {setup.data && (
        <>
          <ol className="steps">
            <li>
              Abra um app autenticador (Google Authenticator, 1Password, Authy) e leia o QR code.
              <div className="qr-box">
                <QrCode value={setup.data.otpauthUrl} label="QR code para o app autenticador" />
              </div>
              <details>
                <summary>Não consigo ler o QR code</summary>
                <p className="small mut">Digite esta chave no app, como conta baseada em tempo:</p>
                <code className="secret mono">{setup.data.secret}</code>
              </details>
            </li>
            <li>Digite abaixo o código de 6 dígitos que o app mostrar.</li>
          </ol>
          <form onSubmit={submit} noValidate>
            {enable.error && <Alert tone="error">{errorMessage(enable.error)}</Alert>}
            <TextField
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
            <Button type="submit" busy={enable.isPending}>
              Ativar
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}

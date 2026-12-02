import {
  changePasswordRequestSchema,
  PASSWORD_MIN_LENGTH,
  twoFactorDisableRequestSchema,
  webRoutes,
} from '@caffio/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { useLogout, useSession } from '../auth/session';
import { api, errorMessage } from '../lib/api';
import { apiFieldErrors, type FieldErrors, zodFieldErrors } from '../lib/forms';
import { sessionKey } from '../lib/query-client';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

function ChangePasswordCard(): ReactNode {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const change = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/password/change', body),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
    },
    onError: (error) => {
      setErrors(apiFieldErrors(error));
    },
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed = changePasswordRequestSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      const issues = zodFieldErrors(parsed.error);
      setErrors({
        ...issues,
        ...(issues.currentPassword ? { currentPassword: 'Informe a senha atual.' } : {}),
      });
      return;
    }
    setErrors({});
    change.mutate(parsed.data);
  };

  return (
    <section className="card" aria-labelledby="card-senha">
      <h2 id="card-senha">Senha</h2>
      <form onSubmit={submit} noValidate>
        {change.isSuccess && (
          <Alert tone="success">Senha alterada. As outras sessões foram encerradas.</Alert>
        )}
        {change.error && Object.keys(errors).length === 0 && (
          <Alert tone="error">{errorMessage(change.error)}</Alert>
        )}
        <TextField
          label="Senha atual"
          type="password"
          name="currentPassword"
          autoComplete="current-password"
          value={currentPassword}
          error={errors.currentPassword}
          onChange={(event) => {
            setCurrentPassword(event.target.value);
          }}
        />
        <TextField
          label="Senha nova"
          type="password"
          name="newPassword"
          autoComplete="new-password"
          value={newPassword}
          error={errors.newPassword}
          hint={`Pelo menos ${String(PASSWORD_MIN_LENGTH)} caracteres.`}
          onChange={(event) => {
            setNewPassword(event.target.value);
          }}
        />
        <Button type="submit" busy={change.isPending}>
          Alterar senha
        </Button>
      </form>
    </section>
  );
}

function DisableTwoFactorForm(): ReactNode {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const disable = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/2fa/disable', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionKey }),
    onError: (error) => {
      setErrors(apiFieldErrors(error));
    },
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed = twoFactorDisableRequestSchema.safeParse({ password, code });
    if (!parsed.success) {
      const issues = zodFieldErrors(parsed.error);
      setErrors({ ...issues, ...(issues.password ? { password: 'Informe a senha.' } : {}) });
      return;
    }
    setErrors({});
    disable.mutate(parsed.data);
  };

  return (
    <details>
      <summary>Desativar a verificação em duas etapas</summary>
      <form onSubmit={submit} noValidate>
        {disable.error && Object.keys(errors).length === 0 && (
          <Alert tone="error">{errorMessage(disable.error)}</Alert>
        )}
        <TextField
          label="Senha"
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        <TextField
          label="Código do autenticador"
          name="code"
          mono
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          value={code}
          error={errors.code}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, ''));
          }}
        />
        <Button type="submit" variant="danger" busy={disable.isPending}>
          Desativar
        </Button>
      </form>
    </details>
  );
}

function TwoFactorCard(): ReactNode {
  const user = useSession().data?.user;
  if (!user) return null;
  const staff = user.role !== 'CLIENTE';

  return (
    <section className="card" aria-labelledby="card-2fa">
      <h2 id="card-2fa">Verificação em duas etapas</h2>
      {user.twoFactorEnabled ? (
        <>
          <p>
            <span className="status status-on">Ativa</span>
          </p>
          <p className="mut">O login pede um código do seu app autenticador além da senha.</p>
          {staff ? (
            <p className="mut small">Contas da equipe não podem desativar o 2FA.</p>
          ) : (
            <DisableTwoFactorForm />
          )}
        </>
      ) : (
        <>
          <p>
            <span className="status">Desativada</span>
          </p>
          <p className="mut">
            Com ela, quem descobrir sua senha ainda precisa do seu celular para entrar.
          </p>
          <Link className="btn btn-primary" to={webRoutes.twoFactorSetup}>
            Ativar
          </Link>
        </>
      )}
    </section>
  );
}

function SessionsCard(): ReactNode {
  const logoutAll = useLogout(true);
  return (
    <section className="card" aria-labelledby="card-sessoes">
      <h2 id="card-sessoes">Sessões</h2>
      <p className="mut">
        Encerra o acesso em todos os navegadores e aparelhos, inclusive neste. Use se perdeu um
        dispositivo ou esqueceu a conta aberta em algum lugar.
      </p>
      <Button
        variant="ghost"
        busy={logoutAll.isPending}
        onClick={() => {
          logoutAll.mutate();
        }}
      >
        Sair de todos os dispositivos
      </Button>
    </section>
  );
}

export function SecurityPage(): ReactNode {
  return (
    <>
      <p className="eyebrow mono">$ caffio config --security</p>
      <h1>
        Senha e <em>segurança</em>.
      </h1>
      <div className="cards">
        <ChangePasswordCard />
        <TwoFactorCard />
        <SessionsCard />
      </div>
    </>
  );
}

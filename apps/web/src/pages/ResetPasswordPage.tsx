import { PASSWORD_MIN_LENGTH, passwordSchema, webRoutes } from '@caffio/shared';
import { useMutation } from '@tanstack/react-query';
import { type SubmitEvent, type ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useHashToken } from '../auth/use-hash-token';
import { AuthLayout } from '../layouts/AuthLayout';
import { api, errorMessage, isApiError } from '../lib/api';
import { apiFieldErrors } from '../lib/forms';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

export function ResetPasswordPage(): ReactNode {
  const token = useHashToken();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string>();

  const reset = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/password/reset', body),
    onSuccess: () => {
      void navigate(webRoutes.login, {
        replace: true,
        state: { notice: 'Senha redefinida. Entre com a senha nova.' },
      });
    },
    onError: (error) => {
      setFieldError(apiFieldErrors(error).password);
    },
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    setFieldError(undefined);
    reset.mutate({ token, password: parsed.data });
  };

  const invalid = token === null || isApiError(reset.error, 'TOKEN_INVALID');

  return (
    <AuthLayout
      command="$ caffio reset --password"
      title={
        invalid ? (
          <>
            Este link <em>não vale mais</em>.
          </>
        ) : (
          <>
            Crie uma senha <em>nova</em>.
          </>
        )
      }
      footer={<Link to={webRoutes.login}>Voltar para o login</Link>}
    >
      {invalid ? (
        <>
          <Alert tone="error">O link de redefinição expirou ou já foi usado.</Alert>
          <Link className="btn btn-primary" to={webRoutes.forgotPassword}>
            Pedir outro link
          </Link>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          {reset.error && fieldError === undefined && (
            <Alert tone="error">{errorMessage(reset.error)}</Alert>
          )}
          <TextField
            label="Senha nova"
            type="password"
            name="password"
            autoComplete="new-password"
            value={password}
            error={fieldError}
            hint={`Pelo menos ${String(PASSWORD_MIN_LENGTH)} caracteres. As outras sessões da conta serão encerradas.`}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
          <Button type="submit" busy={reset.isPending}>
            Salvar senha
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

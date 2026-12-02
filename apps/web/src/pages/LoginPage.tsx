import {
  emailOnlyRequestSchema,
  loginRequestSchema,
  messageResponseSchema,
  sessionResponseSchema,
  webRoutes,
} from '@caffio/shared';
import { useMutation } from '@tanstack/react-query';
import { type SubmitEvent, type ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useEnterSession } from '../auth/session';
import { AuthLayout } from '../layouts/AuthLayout';
import { api, errorMessage } from '../lib/api';
import { apiFieldErrors, type FieldErrors, zodFieldErrors } from '../lib/forms';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

type Mode = 'password' | 'link';

export function LoginPage(): ReactNode {
  const location = useLocation();
  const notice = (location.state as { notice?: unknown } | null)?.notice;
  const enter = useEnterSession();

  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const login = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/login', body, sessionResponseSchema),
    onSuccess: enter,
    onError: (error) => {
      setErrors(apiFieldErrors(error));
    },
  });
  const magicLink = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/magic-link', body, messageResponseSchema),
    onError: (error) => {
      setErrors(apiFieldErrors(error));
    },
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed =
      mode === 'password'
        ? loginRequestSchema.safeParse({ email, password })
        : emailOnlyRequestSchema.safeParse({ email });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    if (mode === 'password') login.mutate(parsed.data);
    else magicLink.mutate(parsed.data);
  };

  const switchMode = (next: Mode): void => {
    setMode(next);
    setErrors({});
    login.reset();
    magicLink.reset();
  };

  const failure = mode === 'password' ? login.error : magicLink.error;
  const hasFieldErrors = Object.keys(errors).length > 0;

  return (
    <AuthLayout
      command="$ caffio login"
      title={
        <>
          Bom te ver <em>de volta</em>.
        </>
      }
      footer={
        <>
          Ainda não tem conta? <Link to={webRoutes.signup}>Criar conta</Link>
        </>
      }
    >
      {typeof notice === 'string' && <Alert tone="success">{notice}</Alert>}
      {magicLink.isSuccess ? (
        <>
          <Alert tone="success">{magicLink.data.message}</Alert>
          <p className="mut small">O link vale por 15 minutos e só funciona uma vez.</p>
          <Button
            variant="ghost"
            onClick={() => {
              switchMode('password');
            }}
          >
            Voltar para o login com senha
          </Button>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          {failure && !hasFieldErrors && <Alert tone="error">{errorMessage(failure)}</Alert>}
          <TextField
            label="E-mail"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            error={errors.email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
          {mode === 'password' && (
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
          )}
          <Button type="submit" busy={login.isPending || magicLink.isPending}>
            {mode === 'password' ? 'Entrar' : 'Enviar link de acesso'}
          </Button>
          <div className="form-links">
            {mode === 'password' ? (
              <>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    switchMode('link');
                  }}
                >
                  Entrar sem senha, com um link por e-mail
                </button>
                <Link to={webRoutes.forgotPassword}>Esqueci a senha</Link>
              </>
            ) : (
              <button
                type="button"
                className="link"
                onClick={() => {
                  switchMode('password');
                }}
              >
                Entrar com senha
              </button>
            )}
          </div>
        </form>
      )}
    </AuthLayout>
  );
}

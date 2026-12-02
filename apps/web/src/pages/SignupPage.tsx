import {
  messageResponseSchema,
  PASSWORD_MIN_LENGTH,
  signupRequestSchema,
  webRoutes,
} from '@caffio/shared';
import { useMutation } from '@tanstack/react-query';
import { type SubmitEvent, type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { AuthLayout } from '../layouts/AuthLayout';
import { api, errorMessage } from '../lib/api';
import { apiFieldErrors, type FieldErrors, zodFieldErrors } from '../lib/forms';
import { toTasteInput } from '../taste/api';
import { PROFILE_CONTENT } from '../taste/content';
import { loadTasteResult } from '../taste/storage';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

export function SignupPage(): ReactNode {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  // Quem respondeu o questionário antes de se cadastrar leva o perfil junto com a conta.
  const [taste] = useState(loadTasteResult);

  const signup = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/signup', body, messageResponseSchema),
    onError: (error) => {
      setErrors(apiFieldErrors(error));
    },
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed = signupRequestSchema.safeParse({
      email,
      password,
      ...(taste && { taste: toTasteInput(taste) }),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    signup.mutate(parsed.data);
  };

  const footer = (
    <>
      Já tem conta? <Link to={webRoutes.login}>Entrar</Link>
    </>
  );

  if (signup.isSuccess) {
    return (
      <AuthLayout
        command="$ caffio init"
        title={
          <>
            Falta só <em>um clique</em>.
          </>
        }
        footer={footer}
      >
        <Alert tone="success">{signup.data.message}</Alert>
        <p className="mut small">
          O link de confirmação vale por 24 horas. Ao clicar nele você já entra na sua conta.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      command="$ caffio init"
      title={
        <>
          Crie sua <em>conta</em>.
        </>
      }
      lead="Só e-mail e senha. O resto a gente pergunta quando for preciso."
      footer={footer}
    >
      <form onSubmit={submit} noValidate>
        {signup.error && Object.keys(errors).length === 0 && (
          <Alert tone="error">{errorMessage(signup.error)}</Alert>
        )}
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
        <TextField
          label="Senha"
          type="password"
          name="password"
          autoComplete="new-password"
          value={password}
          error={errors.password}
          hint={`Pelo menos ${String(PASSWORD_MIN_LENGTH)} caracteres. Uma frase longa vale mais do que símbolos.`}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        {taste && (
          <p className="small mut">
            Seu perfil de paladar ({PROFILE_CONTENT[taste.profile].name}) vai junto com a conta.
          </p>
        )}
        <Button type="submit" busy={signup.isPending}>
          Criar conta
        </Button>
      </form>
    </AuthLayout>
  );
}

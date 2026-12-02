import { emailOnlyRequestSchema, messageResponseSchema, webRoutes } from '@caffio/shared';
import { useMutation } from '@tanstack/react-query';
import { type SubmitEvent, type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { AuthLayout } from '../layouts/AuthLayout';
import { api, errorMessage } from '../lib/api';
import { apiFieldErrors, type FieldErrors, zodFieldErrors } from '../lib/forms';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

export function ForgotPasswordPage(): ReactNode {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const forgot = useMutation({
    mutationFn: (body: unknown) => api.post('/auth/password/forgot', body, messageResponseSchema),
    onError: (error) => {
      setErrors(apiFieldErrors(error));
    },
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const parsed = emailOnlyRequestSchema.safeParse({ email });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    forgot.mutate(parsed.data);
  };

  return (
    <AuthLayout
      command="$ caffio reset --password"
      title={
        <>
          Esqueceu a <em>senha</em>?
        </>
      }
      lead="Informe o e-mail da conta e enviamos um link para criar uma senha nova."
      footer={<Link to={webRoutes.login}>Voltar para o login</Link>}
    >
      {forgot.isSuccess ? (
        <>
          <Alert tone="success">{forgot.data.message}</Alert>
          <p className="mut small">O link vale por 30 minutos e só funciona uma vez.</p>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          {forgot.error && Object.keys(errors).length === 0 && (
            <Alert tone="error">{errorMessage(forgot.error)}</Alert>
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
          <Button type="submit" busy={forgot.isPending}>
            Enviar link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

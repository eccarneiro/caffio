import { type Role, webRoutes } from '@caffio/shared';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { errorMessage } from '../lib/api';
import { ForbiddenPage } from '../pages/ForbiddenPage';
import { Button } from '../ui/Button';
import { FullPageMessage, FullPageSpinner } from '../ui/FullPage';
import { routeAfterAuth, useFrom, useSession } from './session';

function SessionError({ error, retry }: { error: unknown; retry: () => void }): ReactNode {
  return (
    <FullPageMessage title="Não deu para carregar sua sessão" text={errorMessage(error)}>
      <Button onClick={retry}>Tentar de novo</Button>
    </FullPageMessage>
  );
}

/**
 * Protege um grupo de rotas. Sem sessão, manda para o login guardando o destino;
 * com 2FA pendente, manda para a etapa que falta; com o papel errado, mostra o 403.
 * A API repete todas essas checagens: este guard só evita telas que dariam erro.
 */
export function RequireSession({ roles }: { roles?: readonly Role[] }): ReactNode {
  const session = useSession();
  const location = useLocation();

  if (session.isPending) return <FullPageSpinner />;
  if (session.isError) {
    return <SessionError error={session.error} retry={() => void session.refetch()} />;
  }
  if (session.data === null) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to={webRoutes.login} replace state={{ from }} />;
  }
  if (session.data.mfa !== 'OK') {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to={routeAfterAuth(session.data, null)} replace state={{ from }} />;
  }
  if (roles && !roles.includes(session.data.user.role)) return <ForbiddenPage />;
  return <Outlet />;
}

/** Telas de entrada (login, cadastro): quem já tem sessão segue direto para o app. */
export function GuestOnly(): ReactNode {
  const session = useSession();
  const from = useFrom();

  if (session.isPending) return <FullPageSpinner />;
  if (session.isError) {
    return <SessionError error={session.error} retry={() => void session.refetch()} />;
  }
  if (session.data) {
    return <Navigate to={routeAfterAuth(session.data, from)} replace state={{ from }} />;
  }
  return <Outlet />;
}

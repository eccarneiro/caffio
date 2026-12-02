import { webRoutes } from '@caffio/shared';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { routeAfterAuth, useSession } from '../auth/session';
import { FullPageSpinner } from '../ui/FullPage';

/** A raiz não tem tela própria: leva para o login ou para a área de quem está logado. */
export function HomeRedirect(): ReactNode {
  const session = useSession();
  if (session.isPending) return <FullPageSpinner />;
  if (!session.data) return <Navigate to={webRoutes.login} replace />;
  return <Navigate to={routeAfterAuth(session.data, null)} replace />;
}

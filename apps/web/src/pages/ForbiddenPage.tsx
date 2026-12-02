import { homeRouteFor } from '@caffio/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useSession } from '../auth/session';
import { FullPageMessage } from '../ui/FullPage';

export function ForbiddenPage(): ReactNode {
  const session = useSession();
  const home = session.data ? homeRouteFor(session.data.user.role) : '/';
  return (
    <FullPageMessage
      eyebrow="403"
      title="Esta área não é para a sua conta"
      text="Você está logado, mas sem permissão para abrir esta página."
    >
      <Link className="btn btn-primary" to={home}>
        Voltar para o início
      </Link>
    </FullPageMessage>
  );
}

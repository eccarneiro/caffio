import { webRoutes } from '@caffio/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useSession } from '../auth/session';

/** Início da área do cliente. A assinatura e as entregas entram nas próximas fases. */
export function AccountPage(): ReactNode {
  const user = useSession().data?.user;

  return (
    <>
      <p className="eyebrow mono">$ caffio status</p>
      <h1>
        Sua <em>conta</em>.
      </h1>
      <div className="cards">
        <section className="card" aria-labelledby="card-assinatura">
          <h2 id="card-assinatura">Assinatura</h2>
          <p className="mut">
            Você ainda não tem uma assinatura ativa. O painel com plano, próximas entregas e faturas
            aparece aqui assim que a assinatura estiver disponível.
          </p>
        </section>
        <section className="card" aria-labelledby="card-acesso">
          <h2 id="card-acesso">Acesso</h2>
          <dl className="facts">
            <dt>E-mail</dt>
            <dd className="mono">{user?.email}</dd>
            <dt>Verificação em duas etapas</dt>
            <dd>{user?.twoFactorEnabled ? 'Ativa' : 'Desativada'}</dd>
          </dl>
          <Link className="btn btn-ghost" to={webRoutes.accountSecurity}>
            Senha e segurança
          </Link>
        </section>
      </div>
    </>
  );
}

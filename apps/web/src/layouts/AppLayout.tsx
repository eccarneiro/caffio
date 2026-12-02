import { webRoutes } from '@caffio/shared';
import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useLogout, useSession } from '../auth/session';
import { useTasteSync } from '../taste/api';
import { Button } from '../ui/Button';
import { Logo } from '../ui/Logo';

const ROLE_LABEL = { CLIENTE: 'Cliente', OPERADOR: 'Operação', ADMIN: 'Admin' } as const;

/** Casca das áreas logadas: cabeçalho com navegação por papel e o conteúdo da rota. */
export function AppLayout(): ReactNode {
  const session = useSession();
  const logout = useLogout();
  useTasteSync();
  const user = session.data?.user;
  const staff = user !== undefined && user.role !== 'CLIENTE';

  return (
    <div className="app">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="app-top">
        <Logo />
        <nav aria-label="Principal">
          {staff && <NavLink to={webRoutes.admin}>Admin</NavLink>}
          <NavLink to={webRoutes.account} end>
            Conta
          </NavLink>
          <NavLink to={webRoutes.accountTaste}>Paladar</NavLink>
          <NavLink to={webRoutes.accountSecurity}>Segurança</NavLink>
        </nav>
        <div className="app-user">
          {user && (
            <span className="mono mut user-email">
              {user.email}
              {staff && <span className="badge">{ROLE_LABEL[user.role]}</span>}
            </span>
          )}
          <Button
            variant="ghost"
            busy={logout.isPending}
            onClick={() => {
              logout.mutate();
            }}
          >
            Sair
          </Button>
        </div>
      </header>
      <main id="conteudo" className="app-main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

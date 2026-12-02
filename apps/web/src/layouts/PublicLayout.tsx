import { webRoutes } from '@caffio/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '../ui/Logo';

/** Moldura das páginas públicas do app, como o questionário de paladar. */
export function PublicLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="public">
      <div className="grid-bg" aria-hidden="true" />
      <header className="public-top">
        <Logo />
        <Link to={webRoutes.login}>Entrar</Link>
      </header>
      <main className="public-main">{children}</main>
    </div>
  );
}

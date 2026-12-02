import type { ReactNode } from 'react';
import { Logo } from '../ui/Logo';

interface AuthLayoutProps {
  /** Linha de terminal acima do título, como `$ caffio login`. */
  command: string;
  title: ReactNode;
  lead?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/** Moldura das telas de entrada: grid fino ao fundo e um card central. */
export function AuthLayout({ command, title, lead, children, footer }: AuthLayoutProps): ReactNode {
  return (
    <div className="auth">
      <div className="grid-bg" aria-hidden="true" />
      <header className="auth-top">
        <Logo />
      </header>
      <main className="auth-card">
        <p className="eyebrow mono">{command}</p>
        <h1>{title}</h1>
        {lead && <p className="lead mut">{lead}</p>}
        {children}
      </main>
      {footer && <footer className="auth-footer mut">{footer}</footer>}
    </div>
  );
}

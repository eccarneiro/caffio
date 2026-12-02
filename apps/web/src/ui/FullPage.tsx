import type { ReactNode } from 'react';
import { Logo } from './Logo';

export function FullPageSpinner(): ReactNode {
  return (
    <main className="full-page" aria-busy="true">
      <span className="spinner spinner-lg" aria-hidden="true" />
      <p className="sr-only" role="status">
        Carregando…
      </p>
    </main>
  );
}

interface FullPageMessageProps {
  /** Rótulo técnico curto acima do título, como `403`. */
  eyebrow?: string;
  title: string;
  text: string;
  children?: ReactNode;
}

export function FullPageMessage({
  eyebrow,
  title,
  text,
  children,
}: FullPageMessageProps): ReactNode {
  return (
    <main className="full-page">
      <Logo />
      {eyebrow && <p className="eyebrow mono">{eyebrow}</p>}
      <h1>{title}</h1>
      <p className="mut">{text}</p>
      {children && <div className="actions">{children}</div>}
    </main>
  );
}

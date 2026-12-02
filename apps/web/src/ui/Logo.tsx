import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function Logo({ to = '/' }: { to?: string }): ReactNode {
  return (
    <Link to={to} className="logo" aria-label="Caff.io, página inicial">
      Caff
      <span className="dot" aria-hidden="true" />
      io
    </Link>
  );
}

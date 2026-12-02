import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { FullPageMessage } from '../ui/FullPage';

export function NotFoundPage(): ReactNode {
  return (
    <FullPageMessage
      eyebrow="404"
      title="Página não encontrada"
      text="O endereço pode ter mudado, ou o link veio com um erro de digitação."
    >
      <Link className="btn btn-primary" to="/">
        Voltar para o início
      </Link>
    </FullPageMessage>
  );
}

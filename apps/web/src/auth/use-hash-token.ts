import { tokenFromHash } from '@caffio/shared';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

/**
 * Lê o token de um link de e-mail (`#token=`) e o tira da barra de endereço na hora,
 * para não ficar no histórico nem ser copiado junto com a URL.
 */
export function useHashToken(): string | null {
  const navigate = useNavigate();
  const [token] = useState(() => tokenFromHash(window.location.hash));

  useEffect(() => {
    if (window.location.hash !== '') void navigate({ hash: '' }, { replace: true });
  }, [navigate]);

  return token;
}

import type { ReactNode } from 'react';

/** Início da área da equipe. Clientes, lotes e o ciclo do mês entram na fase do admin. */
export function AdminPage(): ReactNode {
  return (
    <>
      <p className="eyebrow mono">$ caffio admin</p>
      <h1>
        Painel da <em>equipe</em>.
      </h1>
      <div className="cards">
        <section className="card" aria-labelledby="card-admin">
          <h2 id="card-admin">Em construção</h2>
          <p className="mut">
            Esta área está restrita à operação e à administração. As telas de clientes, lotes e
            ciclo do mês aparecem aqui conforme forem entregues.
          </p>
        </section>
      </div>
    </>
  );
}

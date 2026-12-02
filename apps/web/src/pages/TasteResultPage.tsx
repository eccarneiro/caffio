import {
  grindSchema,
  planIdSchema,
  suggestGrind,
  suggestPlan,
  type TasteResult,
  webRoutes,
} from '@caffio/shared';
import { type ReactNode, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { PublicLayout } from '../layouts/PublicLayout';
import { Choice, TasteSummary } from '../taste/components';
import { GRIND_LABEL, PLAN_LABEL, PROFILE_CONTENT } from '../taste/content';
import { loadTasteResult, saveTasteResult } from '../taste/storage';

/** Resultado do questionário: perfil, vetor resumido e as sugestões de plano e moagem, editáveis. */
export function TasteResultPage(): ReactNode {
  const [result, setResult] = useState(loadTasteResult);
  if (!result) return <Navigate to={webRoutes.tasteQuiz} replace />;

  const profile = PROFILE_CONTENT[result.profile];
  const update = (changes: Partial<Pick<TasteResult, 'plan' | 'grind'>>): void => {
    const next = { ...result, ...changes };
    saveTasteResult(next);
    setResult(next);
  };

  return (
    <PublicLayout>
      <div className="result">
        <p className="eyebrow mono">$ caffio taste --result</p>
        <h1>
          Seu perfil é <em>{profile.name}</em>.
        </h1>
        <p className="lead">{profile.text}</p>

        <div className="cards">
          <section className="card" aria-labelledby="card-paladar">
            <h2 id="card-paladar">Seu paladar</h2>
            <TasteSummary vector={result.vector} flavors={result.answers.flavors} />
          </section>

          <section className="card" aria-labelledby="card-sugestao">
            <h2 id="card-sugestao">Nossa sugestão</h2>
            <p className="mut">
              Saiu das suas respostas sobre preparo e consumo. Pode trocar à vontade.
            </p>
            <Choice
              label="Plano"
              value={result.plan}
              suggested={suggestPlan(result.answers.cupsPerDay)}
              options={planIdSchema.options}
              labels={PLAN_LABEL}
              onChange={(plan) => {
                update({ plan });
              }}
            />
            <Choice
              label="Moagem"
              value={result.grind}
              suggested={suggestGrind(result.answers.brewMethod)}
              options={grindSchema.options}
              labels={GRIND_LABEL}
              onChange={(grind) => {
                update({ grind });
              }}
            />
          </section>
        </div>

        <div className="result-actions">
          <Link className="btn btn-primary" to={webRoutes.signup}>
            Criar conta
          </Link>
          <Link className="btn btn-ghost" to={webRoutes.tasteQuiz}>
            Ajustar respostas
          </Link>
        </div>
        <p className="small mut">Seu perfil está salvo neste navegador.</p>
      </div>
    </PublicLayout>
  );
}

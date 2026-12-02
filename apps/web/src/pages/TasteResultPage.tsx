import {
  grindSchema,
  planIdSchema,
  suggestGrind,
  suggestPlan,
  type TasteResult,
  webRoutes,
} from '@caffio/shared';
import { type ReactNode, useId, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { PublicLayout } from '../layouts/PublicLayout';
import { FLAVOR_LABEL, GRIND_LABEL, PLAN_LABEL, PROFILE_CONTENT } from '../taste/content';
import { loadTasteResult, saveTasteResult } from '../taste/storage';

/** Barra de 0 a 10. É SVG porque a CSP não deixa definir largura com `style=""`. */
function ScoreBar({ label, value }: { label: string; value: number }): ReactNode {
  return (
    <div className="score">
      <div className="score-head">
        <span className="mut">{label}</span>
        <span className="mono">
          {value.toLocaleString('pt-BR')}
          <span className="sr-only"> de 10</span>
        </span>
      </div>
      <svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
        <rect className="score-track" width="100" height="4" rx="2" />
        <rect className="score-fill" width={value * 10} height="4" rx="2" />
      </svg>
    </div>
  );
}

interface ChoiceProps<V extends string> {
  label: string;
  value: V;
  suggested: V;
  options: readonly V[];
  labels: Record<V, string>;
  onChange: (value: V) => void;
}

function Choice<V extends string>({
  label,
  value,
  suggested,
  options,
  labels,
  onChange,
}: ChoiceProps<V>): ReactNode {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const next = options.find((option) => option === event.target.value);
          if (next) onChange(next);
        }}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {labels[option]}
            {option === suggested ? ' (sugerido)' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}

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
            <div className="scores">
              <ScoreBar label="Acidez" value={result.vector.acidity} />
              <ScoreBar label="Corpo" value={result.vector.body} />
              <ScoreBar label="Doçura" value={result.vector.sweetness} />
            </div>
            <dl className="facts">
              <dt>Sabores favoritos</dt>
              <dd>{result.answers.flavors.map((family) => FLAVOR_LABEL[family]).join(' e ')}</dd>
            </dl>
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

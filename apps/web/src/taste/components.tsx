import type { FlavorFamily, TasteVector } from '@caffio/shared';
import { type ReactNode, useId } from 'react';
import { FLAVOR_LABEL } from './content';

/** Barra de 0 a 10. É SVG porque a CSP não deixa definir largura com `style=""`. */
export function ScoreBar({ label, value }: { label: string; value: number }): ReactNode {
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

export function Choice<V extends string>({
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

/** Resumo do paladar: as três notas principais e os sabores favoritos. */
export function TasteSummary({
  vector,
  flavors,
}: {
  vector: TasteVector;
  flavors: readonly FlavorFamily[];
}): ReactNode {
  return (
    <>
      <div className="scores">
        <ScoreBar label="Acidez" value={vector.acidity} />
        <ScoreBar label="Corpo" value={vector.body} />
        <ScoreBar label="Doçura" value={vector.sweetness} />
      </div>
      <dl className="facts">
        <dt>Sabores favoritos</dt>
        <dd>{flavors.map((family) => FLAVOR_LABEL[family]).join(' e ')}</dd>
      </dl>
    </>
  );
}

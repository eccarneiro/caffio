import { buildTasteResult, type TasteAnswers, tasteAnswersSchema, webRoutes } from '@caffio/shared';
import { type ReactNode, type SubmitEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { PublicLayout } from '../layouts/PublicLayout';
import { QUESTIONS, type QuizQuestion } from '../taste/content';
import {
  loadTasteDraft,
  loadTasteResult,
  saveTasteDraft,
  saveTasteResult,
  type TasteDraft,
} from '../taste/storage';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';

/** Opções marcadas em uma pergunta, sempre como lista (as de escolha única têm um item). */
function selected(draft: TasteDraft, question: QuizQuestion): readonly string[] {
  const value = draft[question.key];
  if (value === undefined) return [];
  return typeof value === 'string' ? [value] : value;
}

function initialState(): { draft: TasteDraft; step: number } {
  // Quem já tem resultado está voltando para ajustar: começa do início, com tudo preenchido.
  const saved = loadTasteResult();
  if (saved) return { draft: saved.answers, step: 0 };
  // Quem parou no meio retoma na primeira pergunta sem resposta.
  const draft = loadTasteDraft();
  const pending = QUESTIONS.findIndex((question) => selected(draft, question).length === 0);
  return { draft, step: pending === -1 ? QUESTIONS.length - 1 : pending };
}

function LevelDots({ level }: { level: 1 | 2 | 3 }): ReactNode {
  return (
    <span className={`dots dots-${String(level)}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

/**
 * Questionário de paladar: público, sem login, uma pergunta por vez.
 * Só coleta as respostas; o perfil é calculado por `buildTasteResult`, do shared.
 */
export function TasteQuizPage(): ReactNode {
  const navigate = useNavigate();
  const [{ draft, step }, setState] = useState(initialState);
  const [error, setError] = useState<string>();

  const question = QUESTIONS[step];
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Ao trocar de pergunta, o foco vai para o título: quem usa teclado ou leitor de tela
  // percebe a mudança e continua do lugar certo.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  if (!question) return null;
  const chosen = selected(draft, question);
  const multiple = question.max !== undefined;
  const last = step === QUESTIONS.length - 1;

  const choose = (value: string, checked: boolean): void => {
    const next = multiple
      ? checked
        ? [...chosen, value].slice(0, question.max)
        : chosen.filter((item) => item !== value)
      : value;
    const updated = { ...draft, [question.key]: next };
    saveTasteDraft(updated);
    setState({ draft: updated, step });
    setError(undefined);
  };

  const goTo = (target: number): void => {
    setError(undefined);
    setState({ draft, step: target });
  };

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    if (chosen.length === 0) {
      setError('Escolha uma opção para continuar.');
      return;
    }
    if (!last) {
      goTo(step + 1);
      return;
    }
    const parsed = tasteAnswersSchema.safeParse(draft);
    if (!parsed.success) {
      // Só acontece se o rascunho guardado estiver incompleto: volta à pergunta que falta.
      const missing = QUESTIONS.findIndex((item) => selected(draft, item).length === 0);
      goTo(Math.max(0, missing));
      setError('Faltou responder esta pergunta.');
      return;
    }
    const answers: TasteAnswers = parsed.data;
    saveTasteResult(buildTasteResult(answers));
    void navigate(webRoutes.tasteResult);
  };

  return (
    <PublicLayout>
      <form className="quiz" onSubmit={submit} noValidate>
        <div className="quiz-progress">
          <p className="eyebrow mono">
            $ caffio taste {question.command}
            <span className="mut">
              {' '}
              · {step + 1} de {QUESTIONS.length}
            </span>
          </p>
          <progress
            value={step + 1}
            max={QUESTIONS.length}
            aria-label={`Pergunta ${String(step + 1)} de ${String(QUESTIONS.length)}`}
          />
        </div>

        <fieldset aria-describedby={question.help ? 'quiz-help' : undefined}>
          <legend>
            <h1 ref={heading} tabIndex={-1}>
              {question.title}
            </h1>
          </legend>
          {question.help && (
            <p id="quiz-help" className="lead mut">
              {question.help}
            </p>
          )}
          <div className="options">
            {question.options.map((option) => {
              const checked = chosen.includes(option.value);
              const full = multiple && !checked && chosen.length >= (question.max ?? 1);
              return (
                <label key={option.value} className="option">
                  <input
                    type={multiple ? 'checkbox' : 'radio'}
                    name={question.key}
                    value={option.value}
                    checked={checked}
                    disabled={full}
                    onChange={(event) => {
                      choose(option.value, event.target.checked);
                    }}
                  />
                  <span className="option-title">
                    {option.title}
                    {option.level && <LevelDots level={option.level} />}
                  </span>
                  <span className="option-text">{option.text}</span>
                </label>
              );
            })}
          </div>
          {multiple && (
            <p className="small mut" role="status">
              {chosen.length} de {question.max} escolhidos
            </p>
          )}
        </fieldset>

        {error && <Alert tone="error">{error}</Alert>}

        <div className="quiz-nav">
          {step > 0 && (
            <Button
              variant="ghost"
              onClick={() => {
                goTo(step - 1);
              }}
            >
              Voltar
            </Button>
          )}
          <Button type="submit">{last ? 'Ver meu perfil' : 'Continuar'}</Button>
        </div>
      </form>
    </PublicLayout>
  );
}

import { webRoutes } from '@caffio/shared';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { errorMessage } from '../lib/api';
import { useSaveTasteProfile, useTasteProfile } from '../taste/api';
import { quizStart, TasteQuizForm } from '../taste/TasteQuizForm';
import { Alert } from '../ui/Alert';

/** O mesmo questionário, para quem está logado: as respostas vão direto para a conta. */
export function AccountTasteQuizPage(): ReactNode {
  const navigate = useNavigate();
  const taste = useTasteProfile();
  const save = useSaveTasteProfile();

  if (taste.isPending) {
    return (
      <p className="working" role="status">
        <span className="spinner" aria-hidden="true" />
        Carregando seu paladar…
      </p>
    );
  }
  if (taste.isError) return <Alert tone="error">{errorMessage(taste.error)}</Alert>;

  return (
    <TasteQuizForm
      initial={quizStart(taste.data.profile?.answers ?? {}, false)}
      busy={save.isPending}
      failure={save.error ? errorMessage(save.error) : undefined}
      onComplete={(answers) => {
        // Sem moagem e plano: respostas novas pedem sugestões novas.
        save.mutate(
          { answers },
          {
            onSuccess: () => {
              void navigate(webRoutes.accountTaste);
            },
          },
        );
      }}
    />
  );
}

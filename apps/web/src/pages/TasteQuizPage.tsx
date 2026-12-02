import { buildTasteResult, webRoutes } from '@caffio/shared';
import { type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router';
import { PublicLayout } from '../layouts/PublicLayout';
import { loadTasteDraft, loadTasteResult, saveTasteDraft, saveTasteResult } from '../taste/storage';
import { quizStart, TasteQuizForm } from '../taste/TasteQuizForm';

/**
 * Questionário de paladar público: sem login e sem nenhuma chamada à API.
 * O progresso e o resultado ficam no navegador até a pessoa criar a conta.
 */
export function TasteQuizPage(): ReactNode {
  const navigate = useNavigate();
  const [initial] = useState(() => {
    // Quem já tem resultado está voltando para ajustar: começa do início, com tudo preenchido.
    const saved = loadTasteResult();
    return saved ? quizStart(saved.answers, false) : quizStart(loadTasteDraft(), true);
  });

  return (
    <PublicLayout>
      <TasteQuizForm
        initial={initial}
        onDraft={saveTasteDraft}
        onComplete={(answers) => {
          saveTasteResult(buildTasteResult(answers));
          void navigate(webRoutes.tasteResult);
        }}
      />
    </PublicLayout>
  );
}

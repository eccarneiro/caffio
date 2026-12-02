import { tasteAnswersSchema, type TasteResult, tasteResultSchema } from '@caffio/shared';
import type { z } from 'zod';

/**
 * O questionário é público e não exige conta: o resultado fica no navegador até a pessoa se
 * cadastrar. Tudo que é lido daqui passa pelo schema, porque o `localStorage` pode ter sido
 * editado ou gravado por uma versão antiga do questionário.
 */
const RESULT_KEY = 'caffio.paladar';
const DRAFT_KEY = 'caffio.paladar.rascunho';

const draftSchema = tasteAnswersSchema.partial();
/** Respostas dadas até agora, com o questionário ainda incompleto. */
export type TasteDraft = z.infer<typeof draftSchema>;

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    // Navegação privada, armazenamento bloqueado ou JSON corrompido: segue como se não houvesse nada.
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem armazenamento o questionário continua funcionando; só não sobrevive a um recarregamento.
  }
}

export function loadTasteResult(): TasteResult | null {
  const parsed = tasteResultSchema.safeParse(read(RESULT_KEY));
  return parsed.success ? parsed.data : null;
}

export function saveTasteResult(result: TasteResult): void {
  write(RESULT_KEY, result);
  write(DRAFT_KEY, null);
}

/** Apaga resultado e rascunho: usado depois que o perfil passa a morar na conta. */
export function clearTasteResult(): void {
  write(RESULT_KEY, null);
  write(DRAFT_KEY, null);
}

export function loadTasteDraft(): TasteDraft {
  const parsed = draftSchema.safeParse(read(DRAFT_KEY));
  return parsed.success ? parsed.data : {};
}

export function saveTasteDraft(draft: TasteDraft): void {
  write(DRAFT_KEY, draft);
}

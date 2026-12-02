import type { z } from 'zod';
import { ApiError } from './api';

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

/** Primeiro erro de cada campo, a partir de uma validação Zod que falhou. */
export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    errors[key] ??= issue.message;
  }
  return errors;
}

/** Erros por campo devolvidos pela API em um `VALIDATION_ERROR`. */
export function apiFieldErrors(error: unknown): FieldErrors {
  const errors: FieldErrors = {};
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
    for (const detail of error.details) errors[detail.path] ??= detail.message;
  }
  return errors;
}

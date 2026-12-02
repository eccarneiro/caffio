import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

/**
 * Valida e tipa a entrada com um schema Zod de `@caffio/shared`.
 * Uso: `@Body(new ZodValidationPipe(schema)) body: z.infer<typeof schema>`.
 * O ZodError lançado vira 400 VALIDATION_ERROR no filtro global.
 */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    return this.schema.parse(value);
  }
}

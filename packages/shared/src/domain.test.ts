import { describe, expect, it } from 'vitest';
import { billingIntervalSchema, centsSchema, planIdSchema, roleSchema } from './domain.js';

describe('schemas de domínio', () => {
  it('aceita os papéis, planos e intervalos conhecidos', () => {
    expect(roleSchema.parse('ADMIN')).toBe('ADMIN');
    expect(planIdSchema.parse('PRO')).toBe('PRO');
    expect(billingIntervalSchema.parse('ANUAL')).toBe('ANUAL');
  });

  it('rejeita valores fora do enum', () => {
    expect(roleSchema.safeParse('ROOT').success).toBe(false);
    expect(planIdSchema.safeParse('pro').success).toBe(false);
  });

  it('só aceita centavos inteiros e não negativos', () => {
    expect(centsSchema.parse(8900)).toBe(8900);
    expect(centsSchema.safeParse(89.9).success).toBe(false);
    expect(centsSchema.safeParse(-1).success).toBe(false);
  });
});

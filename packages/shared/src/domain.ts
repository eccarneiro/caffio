import { z } from 'zod';

/** Papéis do RBAC. A ordem não implica hierarquia; as permissões são definidas na API. */
export const roleSchema = z.enum(['CLIENTE', 'OPERADOR', 'ADMIN']);
export type Role = z.infer<typeof roleSchema>;

export const planIdSchema = z.enum(['LITE', 'PRO', 'MAX']);
export type PlanId = z.infer<typeof planIdSchema>;

export const billingIntervalSchema = z.enum(['MENSAL', 'ANUAL']);
export type BillingInterval = z.infer<typeof billingIntervalSchema>;

/** Valores monetários trafegam sempre em centavos inteiros, nunca em ponto flutuante. */
export const centsSchema = z.number().int().nonnegative();
export type Cents = z.infer<typeof centsSchema>;

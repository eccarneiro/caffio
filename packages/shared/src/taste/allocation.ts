import type { TasteProfileKind } from './profile.js';
import { type FlavorFamily, tasteDistance, tasteMatch, type TasteVector } from './vector.js';

/**
 * Um lote conta como "tendo" um sabor quando a nota daquela família chega a este valor.
 * É o corte usado pelas exclusões ("nunca me envie cítricos").
 */
export const EXCLUSION_THRESHOLD = 6;

/** Lote disponível no ciclo, com o estoque em pacotes. */
export interface AllocationLot {
  id: string;
  /** Perfil para o qual o lote foi escolhido neste ciclo. */
  targetProfile: TasteProfileKind;
  vector: TasteVector;
  stock: number;
}

export interface AllocationSubscriber {
  id: string;
  profile: TasteProfileKind;
  vector: TasteVector;
  /** Famílias de sabor que a pessoa pediu para nunca receber. */
  exclusions: readonly FlavorFamily[];
  /** Quantos pacotes o plano dá direito neste ciclo. */
  coffees: number;
  /** Ordem de atendimento quando o estoque não dá para todos: o menor vem primeiro. */
  priority: number;
  /** Lotes recebidos nos últimos ciclos. Só o Explorador usa, para não repetir. */
  recentLotIds?: readonly string[];
}

/**
 * Por que o lote foi escolhido:
 * - `PERFIL`: a melhor opção para a pessoa;
 * - `VIZINHO`: a opção seguinte mais próxima, para planos com mais de um café;
 * - `REPETIDO`: mais um pacote de um lote já alocado, porque faltaram lotes diferentes.
 */
export type AllocationReason = 'PERFIL' | 'VIZINHO' | 'REPETIDO';

export interface AllocationItem {
  lotId: string;
  reason: AllocationReason;
  /** Compatibilidade de 0 a 100 entre o lote e o paladar da pessoa. */
  match: number;
}

/**
 * - `EXCLUSAO_TOTAL`: as exclusões da pessoa barram todos os lotes do ciclo;
 * - `SEM_ESTOQUE`: havia lote compatível, mas o estoque acabou antes.
 * Nos dois casos a decisão é do admin: a função nunca envia um lote excluído por conta própria.
 */
export type AllocationIssue = 'EXCLUSAO_TOTAL' | 'SEM_ESTOQUE';

export interface SubscriberAllocation {
  subscriberId: string;
  items: AllocationItem[];
  /** Pacotes que ficaram sem lote. */
  missing: number;
  issue: AllocationIssue | null;
}

export interface CycleAllocation {
  allocations: SubscriberAllocation[];
  /** Pacotes alocados por lote: é o que o admin usa para planejar a torra. */
  distribution: Record<string, number>;
  remainingStock: Record<string, number>;
}

export function isLotExcluded(lot: AllocationLot, exclusions: readonly FlavorFamily[]): boolean {
  return exclusions.some((family) => lot.vector.flavors[family] >= EXCLUSION_THRESHOLD);
}

const byId = (a: AllocationLot, b: AllocationLot): number =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/**
 * Lotes que a pessoa pode receber, do melhor para o pior. O estoque não entra aqui.
 *
 * Regra geral: o mais próximo do vetor vem primeiro. No empate, ganha o lote escolhido para o
 * perfil da pessoa e, persistindo, o de menor id, para o resultado ser sempre o mesmo.
 *
 * Explorador: quer novidade, não proximidade. Vêm primeiro os lotes que ele não recebeu
 * recentemente; entre esses, o lote "Explorador" do ciclo; só depois a proximidade.
 */
export function rankLots(
  subscriber: AllocationSubscriber,
  lots: readonly AllocationLot[],
): AllocationLot[] {
  const recent = new Set(subscriber.recentLotIds ?? []);
  const explorer = subscriber.profile === 'EXPLORADOR';
  const targetsProfile = (lot: AllocationLot): number =>
    lot.targetProfile === subscriber.profile ? 0 : 1;

  return lots
    .filter((lot) => !isLotExcluded(lot, subscriber.exclusions))
    .sort((a, b) => {
      if (explorer) {
        const novelty = Number(recent.has(a.id)) - Number(recent.has(b.id));
        if (novelty !== 0) return novelty;
        const target = targetsProfile(a) - targetsProfile(b);
        if (target !== 0) return target;
      }
      const distance =
        tasteDistance(subscriber.vector, a.vector) - tasteDistance(subscriber.vector, b.vector);
      if (Math.abs(distance) > 1e-9) return distance;
      return targetsProfile(a) - targetsProfile(b) || byId(a, b);
    });
}

/**
 * Aloca os lotes de um ciclo. Função pura: mesma entrada, mesmo resultado.
 *
 * Os assinantes são atendidos por `priority` (e por id no empate), um de cada vez, consumindo
 * o estoque. Cada um recebe primeiro lotes diferentes, na ordem de `rankLots`; se ainda faltar
 * pacote e houver estoque, repete o melhor lote disponível. É uma alocação gulosa: simples de
 * explicar a um assinante e suficiente enquanto houver um lote por perfil.
 */
export function allocateCycle(
  subscribers: readonly AllocationSubscriber[],
  lots: readonly AllocationLot[],
): CycleAllocation {
  const stock = new Map(lots.map((lot) => [lot.id, Math.max(0, Math.floor(lot.stock))]));
  const distribution: Record<string, number> = Object.fromEntries(lots.map((lot) => [lot.id, 0]));

  const take = (lot: AllocationLot): boolean => {
    const left = stock.get(lot.id) ?? 0;
    if (left <= 0) return false;
    stock.set(lot.id, left - 1);
    distribution[lot.id] = (distribution[lot.id] ?? 0) + 1;
    return true;
  };

  const queue = [...subscribers].sort(
    (a, b) => a.priority - b.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );

  const allocations = queue.map((subscriber): SubscriberAllocation => {
    const wanted = Math.max(0, Math.floor(subscriber.coffees));
    const ranked = rankLots(subscriber, lots);
    const items: AllocationItem[] = [];
    const add = (lot: AllocationLot, reason: AllocationReason): void => {
      items.push({ lotId: lot.id, reason, match: tasteMatch(subscriber.vector, lot.vector) });
    };

    for (const lot of ranked) {
      if (items.length >= wanted) break;
      if (take(lot)) add(lot, items.length === 0 ? 'PERFIL' : 'VIZINHO');
    }
    while (items.length < wanted) {
      const again = ranked.find((lot) => take(lot));
      if (!again) break;
      add(again, items.length === 0 ? 'PERFIL' : 'REPETIDO');
    }

    const missing = wanted - items.length;
    const issue: AllocationIssue | null =
      missing === 0 ? null : ranked.length === 0 ? 'EXCLUSAO_TOTAL' : 'SEM_ESTOQUE';
    return { subscriberId: subscriber.id, items, missing, issue };
  });

  return { allocations, distribution, remainingStock: Object.fromEntries(stock) };
}

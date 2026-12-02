import {
  buildTasteResult,
  type FlavorFamily,
  type SavedTasteProfile,
  type TasteProfileInput,
  type TasteProfileResponse,
  tasteAnswersSchema,
  tasteVectorSchema,
} from '@caffio/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, type TasteProfile } from '../generated/prisma/client.js';
import { PrismaService } from '../infra/prisma/prisma.service.js';

/** Cliente do Prisma ou uma transação dele. */
type Db = Prisma.TransactionClient;

function toSaved(row: TasteProfile): SavedTasteProfile {
  return {
    revision: row.revision,
    profile: row.profile,
    // O JSON gravado é sempre produzido por `buildTasteResult`; o parse garante o contrato na saída.
    vector: tasteVectorSchema.parse(row.vector),
    answers: tasteAnswersSchema.parse(row.answers),
    grind: row.grind,
    plan: row.suggestedPlan,
    updatedAt: row.createdAt.toISOString(),
  };
}

/** O `jsonb` do Postgres não preserva a ordem das chaves: compara com as chaves ordenadas. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );
}

const sameJson = (a: unknown, b: unknown): boolean => canonical(a) === canonical(b);

/**
 * Perfil de paladar do usuário. É versionado: cada alteração grava uma revisão nova, e o
 * perfil atual é a de maior número. Perfil e vetor são sempre recalculados aqui, a partir
 * das respostas; o que o cliente disser sobre eles é ignorado.
 */
@Injectable()
export class TasteService {
  constructor(private readonly prisma: PrismaService) {}

  private current(db: Db, userId: string): Promise<TasteProfile | null> {
    return db.tasteProfile.findFirst({ where: { userId }, orderBy: { revision: 'desc' } });
  }

  async get(userId: string): Promise<TasteProfileResponse> {
    const [profile, exclusions] = await Promise.all([
      this.current(this.prisma, userId),
      this.prisma.tasteExclusion.findMany({ where: { userId }, orderBy: { family: 'asc' } }),
    ]);
    return {
      profile: profile ? toSaved(profile) : null,
      exclusions: exclusions.map((row) => row.family),
    };
  }

  /** Grava uma revisão nova. Se nada mudou em relação à atual, devolve a atual sem gravar. */
  private async write(db: Db, userId: string, input: TasteProfileInput): Promise<TasteProfile> {
    const result = buildTasteResult(input.answers);
    const grind = input.grind ?? result.grind;
    const suggestedPlan = input.plan ?? result.plan;

    const current = await this.current(db, userId);
    const sameAnswers = current !== null && sameJson(current.answers, result.answers);
    if (
      current &&
      sameAnswers &&
      current.grind === grind &&
      current.suggestedPlan === suggestedPlan
    ) {
      return current;
    }
    return db.tasteProfile.create({
      data: {
        userId,
        revision: (current?.revision ?? 0) + 1,
        quizVersion: result.version,
        source: sameAnswers ? 'EDICAO' : 'QUESTIONARIO',
        profile: result.profile,
        answers: result.answers,
        vector: result.vector,
        grind,
        suggestedPlan,
      },
    });
  }

  async save(userId: string, input: TasteProfileInput): Promise<SavedTasteProfile> {
    try {
      return toSaved(await this.prisma.$transaction((tx) => this.write(tx, userId, input)));
    } catch (error) {
      // Duas gravações simultâneas disputaram o mesmo número de revisão: a segunda tenta de novo.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return toSaved(await this.prisma.$transaction((tx) => this.write(tx, userId, input)));
      }
      throw error;
    }
  }

  /**
   * Perfil enviado junto com o cadastro. Roda na mesma transação que cria ou reaproveita a
   * conta ainda não confirmada, e apaga antes o que houver: um cadastro anterior com o mesmo
   * e-mail pode ter sido feito por outra pessoa, e nada dela pode sobrar para o dono da caixa.
   */
  async replaceOnSignup(
    db: Db,
    userId: string,
    input: TasteProfileInput | undefined,
  ): Promise<void> {
    await db.tasteProfile.deleteMany({ where: { userId } });
    await db.tasteExclusion.deleteMany({ where: { userId } });
    if (input) await this.write(db, userId, input);
  }

  async setExclusions(userId: string, families: readonly FlavorFamily[]): Promise<FlavorFamily[]> {
    await this.prisma.$transaction([
      this.prisma.tasteExclusion.deleteMany({
        where: { userId, family: { notIn: [...families] } },
      }),
      this.prisma.tasteExclusion.createMany({
        data: families.map((family) => ({ userId, family })),
        skipDuplicates: true,
      }),
    ]);
    return (await this.get(userId)).exclusions;
  }
}

import {
  BadRequestException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { toProblem } from './all-exceptions.filter.js';
import { AppError } from './app-error.js';

describe('toProblem', () => {
  it('AppError passa como está', () => {
    const details = [{ path: 'email', message: 'já cadastrado' }];
    expect(toProblem(new AppError('CONFLICT', 409, 'Conflito.', details))).toEqual({
      status: 409,
      code: 'CONFLICT',
      message: 'Conflito.',
      details,
    });
  });

  it('ZodError vira 400 com o caminho de cada campo', () => {
    const result = z
      .object({ endereco: z.object({ cep: z.string() }) })
      .safeParse({ endereco: {} });
    expect(result.success).toBe(false);
    const problem = toProblem(result.error);
    expect(problem).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(problem.details?.[0]?.path).toBe('endereco.cep');
  });

  it('exceções HTTP do Nest usam as nossas mensagens, não as do framework', () => {
    expect(toProblem(new NotFoundException('Cannot GET /api/x'))).toEqual({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Recurso não encontrado.',
    });
    expect(toProblem(new BadRequestException()).code).toBe('VALIDATION_ERROR');
  });

  it('status 4xx sem mapeamento vira HTTP_ERROR mantendo o status', () => {
    expect(toProblem(new HttpException('I am a teapot', 418))).toMatchObject({
      status: 418,
      code: 'HTTP_ERROR',
    });
  });

  it('5xx e erros desconhecidos viram 500 genérico', () => {
    for (const error of [
      new InternalServerErrorException('db down'),
      new Error('x'),
      'texto',
      null,
    ]) {
      expect(toProblem(error)).toEqual({
        status: 500,
        code: 'INTERNAL_ERROR',
        message: 'Erro interno. Tente novamente em instantes.',
      });
    }
  });
});

import type { ApiErrorCode, ApiErrorDetail, ApiErrorResponse } from '@caffio/shared';
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { ZodError } from 'zod';
import { AppError } from './app-error.js';

interface Problem {
  status: number;
  code: ApiErrorCode;
  message: string;
  details?: ApiErrorDetail[];
}

const BY_STATUS: Record<number, { code: ApiErrorCode; message: string }> = {
  400: { code: 'VALIDATION_ERROR', message: 'Requisição inválida.' },
  401: { code: 'UNAUTHENTICATED', message: 'Faça login para continuar.' },
  403: { code: 'FORBIDDEN', message: 'Você não tem permissão para fazer isso.' },
  404: { code: 'NOT_FOUND', message: 'Recurso não encontrado.' },
  409: { code: 'CONFLICT', message: 'Conflito com o estado atual do recurso.' },
  429: { code: 'RATE_LIMITED', message: 'Muitas tentativas. Aguarde um pouco e tente de novo.' },
};

const INTERNAL: Problem = {
  status: 500,
  code: 'INTERNAL_ERROR',
  message: 'Erro interno. Tente novamente em instantes.',
};

export function zodDetails(error: ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}

/** Traduz qualquer exceção para o formato único de erro. Função pura, testada à parte. */
export function toProblem(exception: unknown): Problem {
  if (exception instanceof AppError) {
    return {
      status: exception.status,
      code: exception.code,
      message: exception.message,
      ...(exception.details ? { details: exception.details } : {}),
    };
  }
  if (exception instanceof ZodError) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos.',
      details: zodDetails(exception),
    };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    if (status >= 500) return INTERNAL;
    // As mensagens padrão do Nest são em inglês e citam a rota; usamos as nossas.
    const known = BY_STATUS[status];
    return known
      ? { status, ...known }
      : { status, code: 'HTTP_ERROR', message: 'Não foi possível concluir a requisição.' };
  }
  return INTERNAL;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request & { id?: string }>();
    const res = http.getResponse<Response>();
    const problem = toProblem(exception);

    if (problem.status >= 500) {
      this.logger.error({ err: exception }, 'Erro não tratado');
    }
    if (res.headersSent) return;
    if (exception instanceof AppError && exception.headers) res.set(exception.headers);

    const requestId = typeof req.id === 'string' ? req.id : undefined;
    const body: ApiErrorResponse = {
      error: {
        code: problem.code,
        message: problem.message,
        ...(problem.details ? { details: problem.details } : {}),
        ...(requestId ? { requestId } : {}),
      },
    };
    res.status(problem.status).json(body);
  }
}

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/** Error body as defined by RFC 9457. */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  /** The resource that already exists, on a 409. */
  existing?: unknown;
  /** Field errors by key, on a 400 about a form. */
  errors?: Record<string, string>;
}

function detailOf(exception: HttpException): string | undefined {
  const body = exception.getResponse();
  if (typeof body === 'string') return body;
  const message = (body as { message?: string | string[] }).message;
  return Array.isArray(message) ? message.join('; ') : message;
}

export function toProblem(exception: unknown, instance: string): ProblemDetails {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const body = exception.getResponse();
    const extensions =
      typeof body === 'object'
        ? (({ existing, errors }: ProblemDetails) => ({
            ...(existing === undefined ? {} : { existing }),
            ...(errors === undefined ? {} : { errors }),
          }))(body as ProblemDetails)
        : {};
    return {
      type: 'about:blank',
      title:
        HttpStatus[status]
          ?.toLowerCase()
          .split('_')
          .map((word) => word[0].toUpperCase() + word.slice(1))
          .join(' ') ?? 'Error',
      status,
      detail: detailOf(exception),
      instance,
      ...extensions,
    };
  }
  return { type: 'about:blank', title: 'Internal Server Error', status: 500, instance };
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  constructor(
    private readonly logger: Pick<Logger, 'error'> = new Logger(ProblemDetailsFilter.name),
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const problem = toProblem(exception, request.originalUrl);
    if (!(exception instanceof HttpException)) {
      // The client only sees a generic 500: the cause goes to the logs.
      const error = exception instanceof Error ? exception : new Error(String(exception));
      this.logger.error(error.message, error.stack);
    }
    http
      .getResponse<Response>()
      .status(problem.status)
      .type('application/problem+json')
      .send(problem);
  }
}

import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string | null;
    timestamp: string;
    path: string;
  };
}

const STATUS_CODES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_ERROR',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      throw exception;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { id?: string }>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const { code, message, details } = this.describe(exception, status);

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} failed with ${status}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.debug(`${request.method} ${request.originalUrl} answered ${status}: ${message}`);
    }

    const body: ErrorBody = {
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
        requestId: request.id ?? null,
        timestamp: new Date().toISOString(),
        path: request.originalUrl ?? request.url,
      },
    };

    if (!response.headersSent) {
      response.status(status).json(body);
    }
  }

  private describe(
    exception: unknown,
    status: number,
  ): { code: string; message: string; details?: unknown } {
    if (exception instanceof HttpException) {
      const payload = exception.getResponse();

      if (typeof payload === 'string') {
        return { code: STATUS_CODES[status] ?? 'HTTP_ERROR', message: payload };
      }

      if (payload && typeof payload === 'object') {
        const record = payload as Record<string, unknown>;
        const payloadMessage = record.message;
        const normalizedMessage = Array.isArray(payloadMessage)
          ? payloadMessage.join('; ')
          : typeof payloadMessage === 'string'
            ? payloadMessage
            : exception.message;

        return {
          code:
            typeof record.code === 'string'
              ? record.code
              : status === HttpStatus.BAD_REQUEST
                ? 'VALIDATION_ERROR'
                : (STATUS_CODES[status] ?? 'HTTP_ERROR'),
          message: normalizedMessage,
          details: record.details ?? record.errors,
        };
      }

      return { code: STATUS_CODES[status] ?? 'HTTP_ERROR', message: exception.message };
    }

    const prismaCode = (exception as { code?: unknown } | null)?.code;
    if (typeof prismaCode === 'string' && prismaCode.startsWith('P')) {
      switch (prismaCode) {
        case 'P2002':
          return {
            code: 'CONFLICT',
            message: 'A record with the same unique values already exists',
          };
        case 'P2003':
          return { code: 'CONFLICT', message: 'The related record does not exist' };
        case 'P2025':
          return { code: 'NOT_FOUND', message: 'The requested record was not found' };
        default:
          return { code: 'DATABASE_ERROR', message: 'The database operation failed' };
      }
    }

    return {
      code: 'INTERNAL_ERROR',
      message: status >= 500 ? 'Internal server error' : 'Request failed',
    };
  }
}

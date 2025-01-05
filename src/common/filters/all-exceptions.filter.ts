import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';
import { STATUS_CODES } from 'http';
import { RequestWithId } from '../logging/request-logging.middleware';

type NestErrorResponse = {
  message?: string | string[];
  error?: string;
};

type DescribedError = {
  status: number;
  message: string | string[];
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();
    const { status, message } = this.describe(exception);

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.originalUrl} failed with ${status}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json({
      statusCode: status,
      error: STATUS_CODES[status] ?? 'Error',
      message,
      path: request.originalUrl,
      requestId: request.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  private describe(exception: unknown): DescribedError {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();

      if (typeof payload === 'string') {
        return { status, message: payload };
      }

      const body = payload as NestErrorResponse;

      return {
        status,
        message: body.message ?? STATUS_CODES[status] ?? 'Error',
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.describePrisma(exception);
    }

    const status = this.statusOf(exception);

    if (status < HttpStatus.INTERNAL_SERVER_ERROR) {
      return { status, message: STATUS_CODES[status] ?? 'Request failed' };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }

  private describePrisma(error: Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        return {
          status: HttpStatus.CONFLICT,
          message: 'A record with this value already exists',
        };
      case 'P2003':
        return {
          status: HttpStatus.CONFLICT,
          message: 'This request conflicts with a related record',
        };
      case 'P2025':
        return {
          status: HttpStatus.NOT_FOUND,
          message: 'Record not found',
        };
      case 'P2034':
        return {
          status: HttpStatus.CONFLICT,
          message: 'The request conflicted with another change; try again',
        };
      default:
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Internal server error',
        };
    }
  }

  private statusOf(exception: unknown): number {
    if (typeof exception === 'object' && exception !== null) {
      const { status, statusCode } = exception as {
        status?: unknown;
        statusCode?: unknown;
      };
      const value = status ?? statusCode;

      if (typeof value === 'number' && value >= 400 && value <= 599) {
        return value;
      }
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }
}

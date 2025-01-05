import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { JsonLogger } from './json-logger';

export type RequestWithId = Request & { requestId?: string };

type RequestWithUser = RequestWithId & { user?: { id: string } };

export function requestLogging(logger: JsonLogger) {
  return (request: Request, response: Response, next: NextFunction) => {
    const startedAt = Date.now();
    const requestId = randomUUID();

    (request as RequestWithId).requestId = requestId;
    response.setHeader('x-request-id', requestId);

    response.once('finish', () => {
      logger.log(
        {
          requestId,
          method: request.method,
          path: request.path,
          status: response.statusCode,
          durationMs: Date.now() - startedAt,
          userId: (request as RequestWithUser).user?.id,
        },
        'HTTP',
      );
    });

    next();
  };
}

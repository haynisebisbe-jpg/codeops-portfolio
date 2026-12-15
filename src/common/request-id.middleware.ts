import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

const logger = new Logger('HTTP');

/** Gives every request an id, returns it in the X-Request-Id header and logs the request. */
export function requestId(req: Request, res: Response, next: NextFunction): void {
  const id = randomUUID();
  res.setHeader('X-Request-Id', id);
  logger.log(`${id} ${req.method} ${req.originalUrl}`);
  next();
}

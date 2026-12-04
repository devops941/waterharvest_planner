import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { fail } from '@/utils/response';

export class HttpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return fail(res, 'Uploaded file exceeds maximum allowed size (5 MB).', 413);
    }
    return fail(res, `Upload error: ${err.message}`, 400);
  }

  if (err instanceof HttpError) {
    return fail(res, err.message, err.status);
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return fail(res, 'Invalid JSON body.', 400);
  }

  const message = err instanceof Error ? err.message : String(err);
  return fail(res, message || 'Internal server error', 500);
}

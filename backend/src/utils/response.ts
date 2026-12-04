import type { Response } from 'express';

export function ok<T>(
  res: Response,
  data: T,
  init?: { warnings?: string[]; status?: number },
): Response {
  const body: { success: true; data: T; warnings?: string[] } = {
    success: true,
    data,
  };
  if (init?.warnings && init.warnings.length > 0) {
    body.warnings = init.warnings;
  }
  return res.status(init?.status ?? 200).json(body);
}

export function fail(res: Response, error: string, status = 400): Response {
  return res.status(status).json({ success: false, error });
}

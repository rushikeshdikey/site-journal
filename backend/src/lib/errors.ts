export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  constructor(code: string, message: string, status = 400, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const Errors = {
  unauthorized: (msg = 'unauthorized') => new AppError('unauthorized', msg, 401),
  forbidden: (msg = 'forbidden') => new AppError('forbidden', msg, 403),
  notFound: (msg = 'not found') => new AppError('not_found', msg, 404),
  conflict: (msg = 'conflict') => new AppError('conflict', msg, 409),
  validation: (msg = 'validation error', details?: unknown) =>
    new AppError('validation', msg, 422, details),
  badRequest: (msg = 'bad request', details?: unknown) =>
    new AppError('bad_request', msg, 400, details),
} as const;

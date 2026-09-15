import fp from 'fastify-plugin';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

export default fp(async function errorPlugin(app) {
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) {
      req.log.warn({ code: err.code, msg: err.message }, 'app error');
      return reply.status(err.status).send({
        error: err.message,
        code: err.code,
        requestId: req.requestId,
        details: err.details,
      });
    }
    if (err instanceof ZodError) {
      req.log.warn({ issues: err.issues }, 'validation error');
      return reply.status(422).send({
        error: 'validation failed',
        code: 'validation',
        requestId: req.requestId,
        details: err.issues,
      });
    }
    if ((err as { statusCode?: number }).statusCode === 429) {
      return reply.status(429).send({
        error: 'too many requests',
        code: 'rate_limited',
        requestId: req.requestId,
      });
    }
    req.log.error({ err }, 'unhandled error');
    return reply.status(500).send({
      error: 'internal server error',
      code: 'internal',
      requestId: req.requestId,
    });
  });
});

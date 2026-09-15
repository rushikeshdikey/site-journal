import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import { env } from '../config/env.js';
import { Errors } from '../lib/errors.js';

const PUBLIC_PREFIXES = ['/api/auth/login', '/api/auth/refresh', '/api/healthz', '/api/readyz'];

export default fp(async function authPlugin(app) {
  await app.register(fastifyJwt, {
    secret: {
      private: env.JWT_PRIVATE_KEY,
      public: env.JWT_PUBLIC_KEY,
    },
    sign: { algorithm: 'RS256', expiresIn: '15m' },
    verify: { algorithms: ['RS256'] },
  });

  app.addHook('onRequest', async (req) => {
    const url = req.raw.url ?? '';
    if (PUBLIC_PREFIXES.some((p) => url.startsWith(p))) return;
    // /api/uploads/:key is auth-required too (fall through).
    try {
      await req.jwtVerify();
      const payload = req.user as unknown as { sub: string; tenantId: string; role: string; iat: number; exp: number };
      req.tenantId = payload.tenantId;
    } catch {
      throw Errors.unauthorized('invalid or missing token');
    }
  });
});

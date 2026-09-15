import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { env } from './config/env.js';
import { prisma } from './prisma.js';
import requestIdPlugin from './plugins/request-id.js';
import authPlugin from './plugins/auth.js';
import errorPlugin from './plugins/error.js';
import { healthRoutes } from './api/health.js';
import { authRoutes } from './api/auth.js';
import { siteRoutes } from './api/sites.js';
import { userRoutes } from './api/users.js';
import { materialRoutes } from './api/materials.js';
import { labourRoutes } from './api/labour.js';
import { machineryRoutes } from './api/machinery.js';
import { uploadRoutes } from './api/uploads.js';

async function build() {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport:
        env.NODE_ENV === 'development'
          ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss.l' } }
          : undefined,
    },
    bodyLimit: 16 * 1024 * 1024,
    trustProxy: true,
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
    allowList: (req) => req.url?.startsWith('/api/healthz') ?? false,
  });

  await app.register(requestIdPlugin);
  await app.register(errorPlugin);
  await app.register(authPlugin);

  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(siteRoutes, { prefix: '/api/sites' });
  await app.register(userRoutes, { prefix: '/api/users' });
  await app.register(materialRoutes, { prefix: '/api/materials' });
  await app.register(labourRoutes, { prefix: '/api/labour' });
  await app.register(machineryRoutes, { prefix: '/api/machinery' });
  await app.register(uploadRoutes, { prefix: '/api/uploads' });

  return app;
}

async function main() {
  const app = await build();
  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'shutting down');
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
}

if (process.env.NODE_ENV !== 'test') {
  main().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  });
}

export { build };

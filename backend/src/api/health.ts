import type { FastifyPluginAsync } from 'fastify';
import { prisma } from '../prisma.js';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/healthz', async () => ({ ok: true }));
  app.get('/readyz', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  });
};

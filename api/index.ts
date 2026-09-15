// Vercel serverless entry for the Fastify backend.
//
// Vercel's `@vercel/node` runtime compiles the TypeScript in this file AND
// any files it imports. We import the backend directly from source so we
// don't need a separate build step in the Vercel buildCommand — Vercel
// bundles the required files transparently.
//
// One warm instance = one Fastify app. Cold start pays the boot cost once.
// Prisma keeps its connection pool warm across invocations on the same
// instance; each cold instance opens a fresh pool.

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { FastifyInstance } from 'fastify';
import { build } from '../backend/src/server.js';

let cached: Promise<FastifyInstance> | undefined;

async function getApp(): Promise<FastifyInstance> {
  if (cached) return cached;
  cached = (async () => {
    const app: FastifyInstance = await build();
    await app.ready();
    return app;
  })();
  return cached;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getApp();
  app.server.emit('request', req, res);
}

export const config = {
  api: {
    // Fastify parses the body itself; disable Vercel's default parser.
    bodyParser: false,
  },
};

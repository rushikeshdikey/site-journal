import fp from 'fastify-plugin';
import { randomUUID } from 'node:crypto';

export default fp(async function requestIdPlugin(app) {
  app.addHook('onRequest', async (req, reply) => {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && incoming ? incoming : randomUUID();
    req.requestId = id;
    reply.header('x-request-id', id);
  });
});

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getSession } from '../plugins/auth-helpers.js';
import { getStorage } from '../storage/index.js';
import { Errors } from '../lib/errors.js';
import { safeJson } from '../lib/json.js';
import { randomUUID } from 'node:crypto';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

interface UploadBody {
  filename: string;
  contentType: string;
  base64: string;
}

const UploadSchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1),
  base64: z.string().min(1),
});

export const uploadRoutes: FastifyPluginAsync = async (app) => {
  app.post('/', async (req) => {
    const s = getSession(req);
    const body = UploadSchema.parse(req.body) as UploadBody;
    if (!ALLOWED_TYPES.has(body.contentType)) throw Errors.validation('unsupported content type');
    const buf = Buffer.from(body.base64, 'base64');
    if (buf.byteLength > MAX_UPLOAD_BYTES) throw Errors.validation('file too large');
    const ext = body.filename.match(/\.[a-zA-Z0-9]+$/)?.[0]?.toLowerCase() ?? '';
    const key = `${s.tenantId}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}${ext}`;
    const result = await getStorage().put(key, buf, body.contentType);
    return safeJson(result);
  });

  app.get('/:key', async (req, reply) => {
    const { key } = z.object({ key: z.string() }).parse(req.params);
    const s = getSession(req);
    const decoded = decodeURIComponent(key);
    if (!decoded.startsWith(`${s.tenantId}/`)) throw Errors.forbidden('cross-tenant fetch');
    const { buf, contentType } = await getStorage().get(decoded);
    reply.header('content-type', contentType);
    return reply.send(buf);
  });
};

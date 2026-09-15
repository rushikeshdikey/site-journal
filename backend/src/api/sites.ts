import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { siteRepo } from '../repositories/site.repo.js';
import { writeAudit } from '../services/audit.service.js';
import { getSession, requireRole } from '../plugins/auth-helpers.js';
import { Errors } from '../lib/errors.js';
import { safeJson } from '../lib/json.js';

const CreateBody = z.object({
  code: z.string().min(1).max(32),
  name: z.string().min(1).max(200),
  address: z.string().nullish(),
  budgetPaise: z.string().nullish(),
  imprestLimitPaise: z.string().nullish(),
});

const PatchBody = z.object({
  name: z.string().min(1).max(200).optional(),
  address: z.string().nullish(),
  budgetPaise: z.string().nullish(),
  imprestLimitPaise: z.string().nullish(),
  active: z.boolean().optional(),
});

const IdParam = z.object({ id: z.string().uuid() });

export const siteRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', async (req) => {
    const s = getSession(req);
    const sites = await siteRepo.listForUser(s.tenantId, s.sub, s.role);
    return safeJson({ sites });
  });

  app.post('/', async (req) => {
    const s = requireRole(req, ['owner']);
    const body = CreateBody.parse(req.body);
    const site = await siteRepo.create({
      tenantId: s.tenantId,
      code: body.code,
      name: body.name,
      address: body.address ?? null,
      budgetPaise: body.budgetPaise ? BigInt(body.budgetPaise) : null,
      imprestLimitPaise: body.imprestLimitPaise ? BigInt(body.imprestLimitPaise) : null,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'site.create',
      entityType: 'site',
      entityId: site.id,
      payload: { code: site.code, name: site.name },
      req,
    });
    return safeJson({ site });
  });

  app.patch('/:id', async (req) => {
    const s = requireRole(req, ['owner']);
    const { id } = IdParam.parse(req.params);
    const body = PatchBody.parse(req.body);
    const row = await siteRepo.findById(s.tenantId, id);
    if (!row) throw Errors.notFound('site');
    const patch: Parameters<typeof siteRepo.update>[1] = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.address !== undefined) patch.address = body.address;
    if (body.active !== undefined) patch.active = body.active;
    if (body.budgetPaise !== undefined) {
      patch.budgetPaise = body.budgetPaise ? BigInt(body.budgetPaise) : null;
    }
    if (body.imprestLimitPaise !== undefined) {
      patch.imprestLimitPaise = body.imprestLimitPaise ? BigInt(body.imprestLimitPaise) : null;
    }
    const site = await siteRepo.update(id, patch);
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'site.update',
      entityType: 'site',
      entityId: id,
      payload: body,
      req,
    });
    return safeJson({ site });
  });

  app.post('/:id/assign', async (req) => {
    const s = requireRole(req, ['owner']);
    const params = IdParam.parse(req.params);
    const body = z.object({ userId: z.string().uuid() }).parse(req.body);
    const a = await siteRepo.assignUser(s.tenantId, params.id, body.userId);
    return safeJson({ assignment: a });
  });
};

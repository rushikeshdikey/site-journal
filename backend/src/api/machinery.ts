import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { machineryService } from '../services/machinery.service.js';
import { writeAudit } from '../services/audit.service.js';
import { getSession } from '../plugins/auth-helpers.js';
import { safeJson } from '../lib/json.js';

const EntryBody = z.object({
  siteId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  machine: z.string().min(1).max(120),
  ownership: z.enum(['own', 'hired']),
  hoursWorked: z.string(),
  idleHours: z.string(),
  dieselLtr: z.string(),
  remark: z.string().nullish(),
});

const EntryPatchBody = z.object({
  machine: z.string().min(1).max(120).optional(),
  ownership: z.enum(['own', 'hired']).optional(),
  hoursWorked: z.string().optional(),
  idleHours: z.string().optional(),
  dieselLtr: z.string().optional(),
  remark: z.string().nullish(),
});

const ListQuery = z.object({
  siteId: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const IdParam = z.object({ id: z.string().uuid() });

export const machineryRoutes: FastifyPluginAsync = async (app) => {
  app.get('/entries', async (req) => {
    const s = getSession(req);
    const q = ListQuery.parse(req.query);
    const { entries, totalHours, totalDieselLtr } = await machineryService.listEntries(s.tenantId, q);
    return safeJson({ entries, totalHours, totalDieselLtr });
  });

  app.post('/entries', async (req) => {
    const s = getSession(req);
    const body = EntryBody.parse(req.body);
    const entry = await machineryService.createEntry({
      tenantId: s.tenantId,
      ...body,
      createdById: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'machinery.create',
      entityType: 'machinery_entry',
      entityId: entry.id,
      req,
    });
    return safeJson({ entry });
  });

  app.patch('/entries/:id', async (req) => {
    const s = getSession(req);
    const { id } = IdParam.parse(req.params);
    const patch = EntryPatchBody.parse(req.body);
    const entry = await machineryService.updateEntry({
      tenantId: s.tenantId,
      id,
      actorId: s.sub,
      actorRole: s.role,
      patch,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'machinery.update',
      entityType: 'machinery_entry',
      entityId: id,
      payload: patch,
      req,
    });
    return safeJson({ entry });
  });

  app.delete('/entries/:id', async (req) => {
    const s = getSession(req);
    const { id } = IdParam.parse(req.params);
    await machineryService.deleteEntry({
      tenantId: s.tenantId,
      id,
      actorId: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'machinery.delete',
      entityType: 'machinery_entry',
      entityId: id,
      req,
    });
    return { ok: true };
  });
};

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { labourService } from '../services/labour.service.js';
import { writeAudit } from '../services/audit.service.js';
import { getSession } from '../plugins/auth-helpers.js';
import { safeJson } from '../lib/json.js';

const EntryBody = z.object({
  siteId: z.string().uuid(),
  dprId: z.string().uuid().nullish(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.enum(['mason', 'helper', 'carpenter', 'bar_bender', 'machine_operator', 'other']),
  source: z.enum(['departmental', 'contractor']),
  count: z.number().int().positive(),
  ratePaise: z.string(),
  contractorName: z.string().nullish(),
  remark: z.string().nullish(),
});

const EntryPatchBody = z.object({
  category: z
    .enum(['mason', 'helper', 'carpenter', 'bar_bender', 'machine_operator', 'other'])
    .optional(),
  source: z.enum(['departmental', 'contractor']).optional(),
  count: z.number().int().positive().optional(),
  ratePaise: z.string().optional(),
  contractorName: z.string().nullish(),
  remark: z.string().nullish(),
});

const BillBody = z.object({
  siteId: z.string().uuid(),
  billNo: z.string().min(1),
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  contractor: z.string().min(1),
  workItem: z.string().min(1),
  unit: z.string().min(1),
  qty: z.string(),
  ratePaise: z.string(),
  measuredBy: z.string().nullish(),
  certifiedBy: z.string().nullish(),
});

const BillPatchBody = z.object({
  contractor: z.string().min(1).optional(),
  workItem: z.string().min(1).optional(),
  unit: z.string().min(1).optional(),
  qty: z.string().optional(),
  ratePaise: z.string().optional(),
  measuredBy: z.string().nullish(),
  certifiedBy: z.string().nullish(),
});

const ListQuery = z.object({
  siteId: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dprId: z.string().uuid().optional(),
});

const IdParam = z.object({ id: z.string().uuid() });

export const labourRoutes: FastifyPluginAsync = async (app) => {
  app.get('/entries', async (req) => {
    const s = getSession(req);
    const q = ListQuery.parse(req.query);
    const { entries, totalAmountPaise } = await labourService.listEntries(s.tenantId, q);
    return safeJson({ entries, totalAmountPaise });
  });

  app.post('/entries', async (req) => {
    const s = getSession(req);
    const body = EntryBody.parse(req.body);
    const entry = await labourService.createEntry({
      tenantId: s.tenantId,
      ...body,
      createdById: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'labour.entry.create',
      entityType: 'labour_entry',
      entityId: entry.id,
      req,
    });
    return safeJson({ entry });
  });

  app.patch('/entries/:id', async (req) => {
    const s = getSession(req);
    const { id } = IdParam.parse(req.params);
    const patch = EntryPatchBody.parse(req.body);
    const entry = await labourService.updateEntry({
      tenantId: s.tenantId,
      id,
      actorId: s.sub,
      actorRole: s.role,
      patch,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'labour.entry.update',
      entityType: 'labour_entry',
      entityId: id,
      payload: patch,
      req,
    });
    return safeJson({ entry });
  });

  app.delete('/entries/:id', async (req) => {
    const s = getSession(req);
    const { id } = IdParam.parse(req.params);
    await labourService.deleteEntry({
      tenantId: s.tenantId,
      id,
      actorId: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'labour.entry.delete',
      entityType: 'labour_entry',
      entityId: id,
      req,
    });
    return { ok: true };
  });

  app.get('/contractor-bills', async (req) => {
    const s = getSession(req);
    const q = ListQuery.parse(req.query);
    const { bills, totalAmountPaise } = await labourService.listContractorBills(s.tenantId, q);
    return safeJson({ bills, totalAmountPaise });
  });

  app.post('/contractor-bills', async (req) => {
    const s = getSession(req);
    const body = BillBody.parse(req.body);
    const bill = await labourService.createContractorBill({
      tenantId: s.tenantId,
      ...body,
      actorId: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'labour.bill.create',
      entityType: 'contractor_bill',
      entityId: bill.id,
      req,
    });
    return safeJson({ bill });
  });

  app.patch('/contractor-bills/:id', async (req) => {
    const s = getSession(req);
    const { id } = IdParam.parse(req.params);
    const patch = BillPatchBody.parse(req.body);
    const bill = await labourService.updateContractorBill({
      tenantId: s.tenantId,
      id,
      actorRole: s.role,
      patch,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'labour.bill.update',
      entityType: 'contractor_bill',
      entityId: id,
      payload: patch,
      req,
    });
    return safeJson({ bill });
  });

  app.delete('/contractor-bills/:id', async (req) => {
    const s = getSession(req);
    const { id } = IdParam.parse(req.params);
    await labourService.deleteContractorBill({
      tenantId: s.tenantId,
      id,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'labour.bill.delete',
      entityType: 'contractor_bill',
      entityId: id,
      req,
    });
    return { ok: true };
  });
};

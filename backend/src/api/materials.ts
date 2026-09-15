import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { materialService } from '../services/material.service.js';
import { writeAudit } from '../services/audit.service.js';
import { getSession, requireRole } from '../plugins/auth-helpers.js';
import { safeJson } from '../lib/json.js';

const ItemCreateBody = z.object({
  name: z.string().min(1).max(120),
  unit: z.string().min(1).max(16),
  varianceNormBps: z.number().int().nonnegative().optional(),
});

const TxnCreateBody = z.object({
  siteId: z.string().uuid(),
  itemId: z.string().uuid(),
  dprId: z.string().uuid().nullish(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(['opening', 'receipt', 'consumption', 'transfer_in', 'transfer_out', 'adjustment']),
  qty: z.string(),
  vendor: z.string().nullish(),
  challanNo: z.string().nullish(),
  activity: z.string().nullish(),
  transferPeerSiteId: z.string().uuid().nullish(),
  remark: z.string().nullish(),
});

const VerifyBody = z.object({
  siteId: z.string().uuid(),
  itemId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  bookQty: z.string(),
  physicalQty: z.string(),
  explanation: z.string().nullish(),
  countersigned: z.boolean().optional(),
});

const TxnListQuery = z.object({
  siteId: z.string().uuid().optional(),
  itemId: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const StockQuery = z.object({
  siteId: z.string().uuid(),
  asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const materialRoutes: FastifyPluginAsync = async (app) => {
  app.get('/items', async (req) => {
    const s = getSession(req);
    const items = await materialService.listItems(s.tenantId);
    return safeJson({ items });
  });

  app.post('/items', async (req) => {
    const s = requireRole(req, ['owner']);
    const body = ItemCreateBody.parse(req.body);
    const item = await materialService.createItem(s.tenantId, body.name, body.unit, body.varianceNormBps);
    return safeJson({ item });
  });

  app.get('/transactions', async (req) => {
    const s = getSession(req);
    const q = TxnListQuery.parse(req.query);
    const transactions = await materialService.listTxns(s.tenantId, q);
    return safeJson({ transactions });
  });

  app.post('/transactions', async (req) => {
    const s = getSession(req);
    const body = TxnCreateBody.parse(req.body);
    const txn = await materialService.recordTxn({
      tenantId: s.tenantId,
      ...body,
      enteredById: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: `material.txn.create.${body.kind}`,
      entityType: 'material_transaction',
      entityId: txn.id,
      req,
    });
    return safeJson({ transaction: txn });
  });

  const TxnPatchBody = z.object({
    qty: z.string().optional(),
    vendor: z.string().nullish(),
    challanNo: z.string().nullish(),
    activity: z.string().nullish(),
    remark: z.string().nullish(),
  });

  app.patch('/transactions/:id', async (req) => {
    const s = getSession(req);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const patch = TxnPatchBody.parse(req.body);
    const txn = await materialService.updateTxn({
      tenantId: s.tenantId,
      id,
      actorId: s.sub,
      actorRole: s.role,
      patch,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'material.txn.update',
      entityType: 'material_transaction',
      entityId: id,
      payload: patch,
      req,
    });
    return safeJson({ transaction: txn });
  });

  app.delete('/transactions/:id', async (req) => {
    const s = getSession(req);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    await materialService.deleteTxn({
      tenantId: s.tenantId,
      id,
      actorId: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'material.txn.delete',
      entityType: 'material_transaction',
      entityId: id,
      req,
    });
    return { ok: true };
  });

  app.delete('/transfers/:id', async (req) => {
    const s = getSession(req);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const result = await materialService.deleteTransfer({
      tenantId: s.tenantId,
      id,
      actorId: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'material.transfer.delete',
      entityType: 'material_transaction',
      entityId: id,
      payload: { deletedIds: result.deleted },
      req,
    });
    return safeJson(result);
  });

  app.get('/stock', async (req) => {
    const s = getSession(req);
    const q = StockQuery.parse(req.query);
    const snapshots = await materialService.stockSnapshot(s.tenantId, q.siteId, q.asOf);
    return safeJson({ siteId: q.siteId, asOf: q.asOf, snapshots });
  });

  app.post('/verifications', async (req) => {
    const s = getSession(req);
    const body = VerifyBody.parse(req.body);
    const v = await materialService.recordVerification({
      tenantId: s.tenantId,
      ...body,
      verifiedById: s.sub,
      actorRole: s.role,
    });
    return safeJson({ verification: v });
  });

  const TransferBody = z.object({
    fromSiteId: z.string().uuid(),
    toSiteId: z.string().uuid(),
    itemId: z.string().uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    qty: z.string().min(1),
    transferChallanNo: z.string().min(1).max(64),
    remark: z.string().nullish(),
  });

  app.post('/transfers', async (req) => {
    const s = getSession(req);
    const body = TransferBody.parse(req.body);
    const result = await materialService.transferBetweenSites({
      tenantId: s.tenantId,
      ...body,
      actorId: s.sub,
      actorRole: s.role,
    });
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'material.transfer',
      entityType: 'material_transaction',
      entityId: result.out.id,
      payload: {
        fromSiteId: body.fromSiteId,
        toSiteId: body.toSiteId,
        itemId: body.itemId,
        qty: body.qty,
        challanNo: result.transferChallanNo,
        peerTxnId: result.in.id,
      },
      req,
    });
    return safeJson(result);
  });
};

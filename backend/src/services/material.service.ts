import { materialRepo } from '../repositories/material.repo.js';
import { siteRepo } from '../repositories/site.repo.js';
import { prisma } from '../prisma.js';
import { D, toDecimal } from '../lib/decimal.js';
import type { Decimal } from '../lib/decimal.js';
import { Errors } from '../lib/errors.js';
import { assertCanMutate } from '../lib/access.js';
import { parseISODate } from '../lib/dates.js';

export const materialService = {
  listItems(tenantId: string) {
    return materialRepo.listItems(tenantId);
  },

  async createItem(tenantId: string, name: string, unit: string, varianceNormBps?: number) {
    return materialRepo.createItem({ tenantId, name, unit, varianceNormBps });
  },

  async recordTxn(input: {
    tenantId: string;
    siteId: string;
    itemId: string;
    dprId?: string | null;
    date: string;
    kind: string;
    qty: string;
    vendor?: string | null;
    challanNo?: string | null;
    activity?: string | null;
    transferPeerSiteId?: string | null;
    remark?: string | null;
    enteredById: string;
    actorRole: string;
  }) {
    const site = await siteRepo.findById(input.tenantId, input.siteId);
    if (!site) throw Errors.notFound('site');
    if (
      !(await siteRepo.userHasAccess(input.tenantId, input.enteredById, input.siteId, input.actorRole))
    ) {
      throw Errors.forbidden('not assigned to site');
    }
    const item = await materialRepo.findItem(input.tenantId, input.itemId);
    if (!item) throw Errors.notFound('material item');

    const qty = new D(input.qty);
    if (qty.lte(0)) throw Errors.validation('qty must be > 0');

    return materialRepo.createTxn({
      tenantId: input.tenantId,
      siteId: input.siteId,
      itemId: input.itemId,
      dprId: input.dprId ?? null,
      date: parseISODate(input.date),
      kind: input.kind,
      qty,
      vendor: input.vendor,
      challanNo: input.challanNo,
      activity: input.activity,
      transferPeerSiteId: input.transferPeerSiteId ?? null,
      remark: input.remark,
      enteredById: input.enteredById,
    });
  },

  listTxns(
    tenantId: string,
    filter: { siteId?: string; itemId?: string; from?: string; to?: string },
  ) {
    return materialRepo.listTxns(tenantId, {
      siteId: filter.siteId,
      itemId: filter.itemId,
      from: filter.from ? parseISODate(filter.from) : undefined,
      to: filter.to ? parseISODate(filter.to) : undefined,
    });
  },

  stockSnapshot(tenantId: string, siteId: string, asOf: string) {
    return materialRepo.stockSnapshot(tenantId, siteId, parseISODate(asOf));
  },

  /**
   * Atomic site-to-site material transfer.
   * Writes two `material_transactions` rows in a single DB transaction:
   *   - `transfer_out` on the source site (peer = destination)
   *   - `transfer_in`  on the destination site (peer = source)
   * Both rows share the same `challan_no` for the audit trail.
   *
   * Access:
   *   - supervisor must be assigned to BOTH source and destination
   *   - owner may transfer between any two sites in the tenant
   */
  async transferBetweenSites(input: {
    tenantId: string;
    fromSiteId: string;
    toSiteId: string;
    itemId: string;
    date: string;
    qty: string;
    transferChallanNo: string;
    remark?: string | null;
    actorId: string;
    actorRole: string;
  }) {
    if (input.fromSiteId === input.toSiteId) {
      throw Errors.validation('source and destination sites must differ');
    }
    const qty = new D(input.qty);
    if (qty.lte(0)) throw Errors.validation('qty must be > 0');
    if (!input.transferChallanNo.trim()) {
      throw Errors.validation('transfer challan number is required');
    }

    const [fromSite, toSite, item] = await Promise.all([
      siteRepo.findById(input.tenantId, input.fromSiteId),
      siteRepo.findById(input.tenantId, input.toSiteId),
      materialRepo.findItem(input.tenantId, input.itemId),
    ]);
    if (!fromSite) throw Errors.notFound('source site');
    if (!toSite) throw Errors.notFound('destination site');
    if (!item) throw Errors.notFound('material item');

    if (input.actorRole !== 'owner') {
      const [fromOk, toOk] = await Promise.all([
        siteRepo.userHasAccess(input.tenantId, input.actorId, input.fromSiteId, input.actorRole),
        siteRepo.userHasAccess(input.tenantId, input.actorId, input.toSiteId, input.actorRole),
      ]);
      if (!fromOk || !toOk) {
        throw Errors.forbidden('must be assigned to both source and destination sites');
      }
    }

    const date = parseISODate(input.date);
    const challan = input.transferChallanNo.trim();

    // Belt-and-braces: guard against overdraft. Not strictly enforced in the
    // workbook (they allow negative on paper) but we surface it as a warning
    // via 409 so a supervisor can't silently pull more than what's on site.
    const snap = await materialRepo.stockSnapshot(input.tenantId, input.fromSiteId, date);
    const row = snap.find((s) => s.itemId === input.itemId);
    if (row) {
      const closing = new D(row.closingQty);
      if (closing.lt(qty)) {
        throw Errors.conflict(
          `not enough stock at source: closing=${closing.toString()} ${row.unit}, requested=${qty.toString()}`,
        );
      }
    }

    return prisma.$transaction(async (tx) => {
      const out = await tx.materialTransaction.create({
        data: {
          tenantId: input.tenantId,
          siteId: input.fromSiteId,
          itemId: input.itemId,
          date,
          kind: 'transfer_out',
          qty,
          challanNo: challan,
          transferPeerSiteId: input.toSiteId,
          activity: `Transfer to ${toSite.code}`,
          remark: input.remark ?? null,
          enteredById: input.actorId,
        },
      });
      const inn = await tx.materialTransaction.create({
        data: {
          tenantId: input.tenantId,
          siteId: input.toSiteId,
          itemId: input.itemId,
          date,
          kind: 'transfer_in',
          qty,
          challanNo: challan,
          transferPeerSiteId: input.fromSiteId,
          activity: `Transfer from ${fromSite.code}`,
          remark: input.remark ?? null,
          enteredById: input.actorId,
        },
      });
      return { transferChallanNo: challan, out, in: inn };
    });
  },

  async recordVerification(input: {
    tenantId: string;
    siteId: string;
    itemId: string;
    date: string;
    bookQty: string;
    physicalQty: string;
    explanation?: string | null;
    countersigned?: boolean;
    verifiedById: string;
    actorRole: string;
  }) {
    const site = await siteRepo.findById(input.tenantId, input.siteId);
    if (!site) throw Errors.notFound('site');
    const item = await materialRepo.findItem(input.tenantId, input.itemId);
    if (!item) throw Errors.notFound('material item');
    if (
      !(await siteRepo.userHasAccess(
        input.tenantId,
        input.verifiedById,
        input.siteId,
        input.actorRole,
      ))
    ) {
      throw Errors.forbidden('not assigned to site');
    }

    const book = toDecimal(input.bookQty);
    const phys = toDecimal(input.physicalQty);
    const variance = phys.sub(book);
    const varianceBps = variance.eq(0)
      ? 0
      : Math.round(variance.abs().div(book.eq(0) ? new D(1) : book).mul(10000).toNumber());
    const withinNorm = varianceBps <= item.varianceNormBps;

    return materialRepo.createVerification({
      tenantId: input.tenantId,
      siteId: input.siteId,
      itemId: input.itemId,
      date: parseISODate(input.date),
      bookQty: book,
      physicalQty: phys,
      variance,
      varianceBps,
      withinNorm,
      explanation: input.explanation ?? null,
      countersigned: input.countersigned ?? false,
      verifiedById: input.verifiedById,
    });
  },

  async updateTxn(input: {
    tenantId: string;
    id: string;
    actorId: string;
    actorRole: string;
    patch: {
      qty?: string;
      vendor?: string | null;
      challanNo?: string | null;
      activity?: string | null;
      remark?: string | null;
    };
  }) {
    const row = await materialRepo.findTxn(input.tenantId, input.id);
    if (!row) throw Errors.notFound('material transaction');
    if (row.kind === 'transfer_in' || row.kind === 'transfer_out') {
      throw Errors.conflict('use the transfer endpoint to edit or delete a transfer');
    }
    assertCanMutate(input.actorRole, input.actorId, row.enteredById);

    const patch: Parameters<typeof materialRepo.updateTxn>[1] = {};
    if (input.patch.qty !== undefined) {
      const q = new D(input.patch.qty);
      if (q.lte(0)) throw Errors.validation('qty must be > 0');
      patch.qty = q;
    }
    if (input.patch.vendor !== undefined) patch.vendor = input.patch.vendor;
    if (input.patch.challanNo !== undefined) patch.challanNo = input.patch.challanNo;
    if (input.patch.activity !== undefined) patch.activity = input.patch.activity;
    if (input.patch.remark !== undefined) patch.remark = input.patch.remark;
    return materialRepo.updateTxn(input.id, patch);
  },

  async deleteTxn(input: { tenantId: string; id: string; actorId: string; actorRole: string }) {
    const row = await materialRepo.findTxn(input.tenantId, input.id);
    if (!row) throw Errors.notFound('material transaction');
    if (row.kind === 'transfer_in' || row.kind === 'transfer_out') {
      throw Errors.conflict('use the transfer endpoint to delete a transfer');
    }
    assertCanMutate(input.actorRole, input.actorId, row.enteredById);
    await materialRepo.deleteTxn(input.id);
    return row;
  },

  async deleteTransfer(input: { tenantId: string; id: string; actorId: string; actorRole: string }) {
    const row = await materialRepo.findTxn(input.tenantId, input.id);
    if (!row) throw Errors.notFound('transfer');
    if (row.kind !== 'transfer_in' && row.kind !== 'transfer_out') {
      throw Errors.validation('not a transfer row');
    }
    assertCanMutate(input.actorRole, input.actorId, row.enteredById);
    const peer = await materialRepo.findTransferPair(input.tenantId, {
      kind: row.kind,
      challanNo: row.challanNo,
      itemId: row.itemId,
      date: row.date,
    });
    if (!peer) throw Errors.conflict('paired transfer row not found — data integrity issue');
    await materialRepo.deleteTransferPair(input.tenantId, [row.id, peer.id]);
    return { deleted: [row.id, peer.id] };
  },
};

export type MaterialService = typeof materialService;
export type _KeepDecimalReferenced = Decimal;

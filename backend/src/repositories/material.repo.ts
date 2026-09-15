import { prisma } from '../prisma.js';
import { D, toDecimal } from '../lib/decimal.js';
import type { Decimal } from '../lib/decimal.js';

export const materialRepo = {
  listItems(tenantId: string) {
    return prisma.materialItem.findMany({
      where: { tenantId, active: true },
      orderBy: { name: 'asc' },
    });
  },

  createItem(input: { tenantId: string; name: string; unit: string; varianceNormBps?: number }) {
    return prisma.materialItem.create({
      data: {
        tenantId: input.tenantId,
        name: input.name,
        unit: input.unit,
        varianceNormBps: input.varianceNormBps ?? 200,
      },
    });
  },

  findItem(tenantId: string, id: string) {
    return prisma.materialItem.findFirst({ where: { tenantId, id } });
  },

  createTxn(input: {
    tenantId: string;
    siteId: string;
    itemId: string;
    dprId?: string | null;
    date: Date;
    kind: string;
    qty: Decimal;
    vendor?: string | null;
    challanNo?: string | null;
    activity?: string | null;
    transferPeerSiteId?: string | null;
    remark?: string | null;
    enteredById: string;
  }) {
    return prisma.materialTransaction.create({ data: input });
  },

  listTxns(tenantId: string, filter: { siteId?: string; itemId?: string; from?: Date; to?: Date }) {
    return prisma.materialTransaction.findMany({
      where: {
        tenantId,
        ...(filter.siteId ? { siteId: filter.siteId } : {}),
        ...(filter.itemId ? { itemId: filter.itemId } : {}),
        ...(filter.from || filter.to
          ? {
              date: {
                ...(filter.from ? { gte: filter.from } : {}),
                ...(filter.to ? { lte: filter.to } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { item: true },
    });
  },

  /**
   * Compute per-item stock snapshots for a site as of `asOf` (inclusive).
   * Runs in-app (Prisma aggregate) — one query per kind avoided by grouping.
   */
  async stockSnapshot(tenantId: string, siteId: string, asOf: Date) {
    const items = await prisma.materialItem.findMany({
      where: { tenantId, active: true },
      orderBy: { name: 'asc' },
    });

    // Grouped aggregation
    const grouped = await prisma.materialTransaction.groupBy({
      by: ['itemId', 'kind'],
      where: { tenantId, siteId, date: { lte: asOf } },
      _sum: { qty: true },
    });

    const idx = new Map<string, Record<string, Decimal>>();
    for (const g of grouped) {
      const row = idx.get(g.itemId) ?? {};
      row[g.kind] = toDecimal(g._sum.qty as unknown as string | number | null);
      idx.set(g.itemId, row);
    }

    return items.map((it) => {
      const r = idx.get(it.id) ?? {};
      const opening = r.opening ?? new D(0);
      const received = r.receipt ?? new D(0);
      const consumed = r.consumption ?? new D(0);
      const tin = r.transfer_in ?? new D(0);
      const tout = r.transfer_out ?? new D(0);
      const adj = r.adjustment ?? new D(0);
      const closing = opening.add(received).add(tin).add(adj).sub(consumed).sub(tout);
      return {
        siteId,
        itemId: it.id,
        itemName: it.name,
        unit: it.unit,
        openingQty: opening.toString(),
        receivedQty: received.toString(),
        consumedQty: consumed.toString(),
        transferInQty: tin.toString(),
        transferOutQty: tout.toString(),
        adjustmentQty: adj.toString(),
        closingQty: closing.toString(),
      };
    });
  },

  findTxn(tenantId: string, id: string) {
    return prisma.materialTransaction.findFirst({ where: { tenantId, id } });
  },

  updateTxn(
    id: string,
    patch: {
      qty?: Decimal;
      vendor?: string | null;
      challanNo?: string | null;
      activity?: string | null;
      remark?: string | null;
    },
  ) {
    return prisma.materialTransaction.update({ where: { id }, data: patch });
  },

  deleteTxn(id: string) {
    return prisma.materialTransaction.delete({ where: { id } });
  },

  /** Find the paired row for a transfer (same tenant + challanNo, opposite kind). */
  findTransferPair(tenantId: string, row: {
    kind: string;
    challanNo: string | null;
    itemId: string;
    date: Date;
  }) {
    if (!row.challanNo) return Promise.resolve(null);
    const peerKind = row.kind === 'transfer_out' ? 'transfer_in' : 'transfer_out';
    return prisma.materialTransaction.findFirst({
      where: {
        tenantId,
        kind: peerKind,
        challanNo: row.challanNo,
        itemId: row.itemId,
        date: row.date,
      },
    });
  },

  async deleteTransferPair(tenantId: string, ids: [string, string]) {
    return prisma.$transaction(async (tx) => {
      await tx.materialTransaction.deleteMany({
        where: { tenantId, id: { in: ids } },
      });
    });
  },

  createVerification(input: {
    tenantId: string;
    siteId: string;
    itemId: string;
    date: Date;
    bookQty: Decimal;
    physicalQty: Decimal;
    variance: Decimal;
    varianceBps: number;
    withinNorm: boolean;
    explanation?: string | null;
    countersigned?: boolean;
    verifiedById: string;
  }) {
    return prisma.materialVerification.create({ data: input });
  },
};

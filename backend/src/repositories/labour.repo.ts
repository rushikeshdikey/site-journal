import { prisma } from '../prisma.js';
import type { Decimal } from '../lib/decimal.js';

export const labourRepo = {
  createEntry(input: {
    tenantId: string;
    siteId: string;
    dprId?: string | null;
    date: Date;
    category: string;
    source: string;
    count: number;
    ratePaise: bigint;
    amountPaise: bigint;
    contractorName?: string | null;
    remark?: string | null;
    createdById: string;
  }) {
    return prisma.labourEntry.create({ data: input });
  },

  listEntries(
    tenantId: string,
    filter: { siteId?: string; from?: Date; to?: Date; dprId?: string },
  ) {
    return prisma.labourEntry.findMany({
      where: {
        tenantId,
        ...(filter.siteId ? { siteId: filter.siteId } : {}),
        ...(filter.dprId ? { dprId: filter.dprId } : {}),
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
    });
  },

  createContractorBill(input: {
    tenantId: string;
    siteId: string;
    billNo: string;
    weekStart: Date;
    contractor: string;
    workItem: string;
    unit: string;
    qty: Decimal;
    ratePaise: bigint;
    amountPaise: bigint;
    measuredBy?: string | null;
    certifiedBy?: string | null;
  }) {
    return prisma.labourContractorBill.create({ data: input });
  },

  listContractorBills(tenantId: string, filter: { siteId?: string; from?: Date; to?: Date }) {
    return prisma.labourContractorBill.findMany({
      where: {
        tenantId,
        ...(filter.siteId ? { siteId: filter.siteId } : {}),
        ...(filter.from || filter.to
          ? {
              weekStart: {
                ...(filter.from ? { gte: filter.from } : {}),
                ...(filter.to ? { lte: filter.to } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ weekStart: 'desc' }, { createdAt: 'desc' }],
    });
  },

  findEntry(tenantId: string, id: string) {
    return prisma.labourEntry.findFirst({ where: { tenantId, id } });
  },

  updateEntry(
    id: string,
    patch: {
      category?: string;
      source?: string;
      count?: number;
      ratePaise?: bigint;
      amountPaise?: bigint;
      contractorName?: string | null;
      remark?: string | null;
    },
  ) {
    return prisma.labourEntry.update({ where: { id }, data: patch });
  },

  deleteEntry(id: string) {
    return prisma.labourEntry.delete({ where: { id } });
  },

  findContractorBill(tenantId: string, id: string) {
    return prisma.labourContractorBill.findFirst({ where: { tenantId, id } });
  },

  updateContractorBill(
    id: string,
    patch: {
      contractor?: string;
      workItem?: string;
      unit?: string;
      qty?: Decimal;
      ratePaise?: bigint;
      amountPaise?: bigint;
      measuredBy?: string | null;
      certifiedBy?: string | null;
    },
  ) {
    return prisma.labourContractorBill.update({ where: { id }, data: patch });
  },

  deleteContractorBill(id: string) {
    return prisma.labourContractorBill.delete({ where: { id } });
  },
};

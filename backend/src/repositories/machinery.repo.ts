import { prisma } from '../prisma.js';
import type { Decimal } from '../lib/decimal.js';

export const machineryRepo = {
  createEntry(input: {
    tenantId: string;
    siteId: string;
    date: Date;
    machine: string;
    ownership: string;
    hoursWorked: Decimal;
    idleHours: Decimal;
    dieselLtr: Decimal;
    remark?: string | null;
    createdById: string;
  }) {
    return prisma.machineryEntry.create({ data: input });
  },

  listEntries(tenantId: string, filter: { siteId?: string; from?: Date; to?: Date }) {
    return prisma.machineryEntry.findMany({
      where: {
        tenantId,
        ...(filter.siteId ? { siteId: filter.siteId } : {}),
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

  findEntry(tenantId: string, id: string) {
    return prisma.machineryEntry.findFirst({ where: { tenantId, id } });
  },

  updateEntry(
    id: string,
    patch: {
      machine?: string;
      ownership?: string;
      hoursWorked?: Decimal;
      idleHours?: Decimal;
      dieselLtr?: Decimal;
      remark?: string | null;
    },
  ) {
    return prisma.machineryEntry.update({ where: { id }, data: patch });
  },

  deleteEntry(id: string) {
    return prisma.machineryEntry.delete({ where: { id } });
  },
};

import { prisma } from '../prisma.js';

export const siteRepo = {
  listForUser(tenantId: string, userId: string, role: string) {
    if (role === 'owner') {
      return prisma.site.findMany({
        where: { tenantId },
        orderBy: { code: 'asc' },
      });
    }
    return prisma.site.findMany({
      where: {
        tenantId,
        assignments: { some: { userId } },
      },
      orderBy: { code: 'asc' },
    });
  },

  findById(tenantId: string, id: string) {
    return prisma.site.findFirst({ where: { tenantId, id } });
  },

  create(input: {
    tenantId: string;
    code: string;
    name: string;
    address?: string | null;
    budgetPaise?: bigint | null;
    imprestLimitPaise?: bigint | null;
  }) {
    return prisma.site.create({ data: input });
  },

  assignUser(tenantId: string, siteId: string, userId: string) {
    return prisma.siteAssignment.upsert({
      where: { siteId_userId: { siteId, userId } },
      update: {},
      create: { tenantId, siteId, userId },
    });
  },

  update(
    id: string,
    patch: {
      name?: string;
      address?: string | null;
      budgetPaise?: bigint | null;
      imprestLimitPaise?: bigint | null;
      active?: boolean;
    },
  ) {
    return prisma.site.update({ where: { id }, data: patch });
  },

  async userHasAccess(tenantId: string, userId: string, siteId: string, role: string): Promise<boolean> {
    if (role === 'owner') {
      const s = await prisma.site.findFirst({ where: { tenantId, id: siteId } });
      return !!s;
    }
    const a = await prisma.siteAssignment.findFirst({
      where: { tenantId, siteId, userId },
    });
    return !!a;
  },
};

import { prisma } from '../prisma.js';
import type { Role } from '@site-journal/common';

export const userRepo = {
  findByEmail(email: string) {
    return prisma.user.findFirst({ where: { email } });
  },

  findById(tenantId: string, id: string) {
    return prisma.user.findFirst({ where: { tenantId, id } });
  },

  listByTenant(tenantId: string) {
    return prisma.user.findMany({
      where: { tenantId },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
  },

  create(input: {
    tenantId: string;
    email: string;
    name: string;
    role: Role;
    passwordHash: string;
  }) {
    return prisma.user.create({ data: input });
  },

  update(
    id: string,
    patch: { name?: string; role?: Role; passwordHash?: string },
  ) {
    return prisma.user.update({ where: { id }, data: patch });
  },
};

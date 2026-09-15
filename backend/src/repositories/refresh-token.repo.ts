import { prisma } from '../prisma.js';

export const refreshTokenRepo = {
  create(input: {
    userId: string;
    tokenHash: string;
    ip?: string | null;
    userAgent?: string | null;
    expiresAt: Date;
  }) {
    return prisma.refreshToken.create({ data: input });
  },

  findByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({ where: { tokenHash } });
  },

  revoke(id: string) {
    return prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  },

  revokeAllForUser(userId: string) {
    return prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};

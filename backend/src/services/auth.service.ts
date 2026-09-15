import { userRepo } from '../repositories/user.repo.js';
import { refreshTokenRepo } from '../repositories/refresh-token.repo.js';
import { hashPassword, newRefreshToken, sha256, verifyPassword } from '../lib/hash.js';
import { normalizeIndianPhoneLoose } from '../lib/phone.js';
import { Errors } from '../lib/errors.js';
import type { Role } from '@site-journal/common';

const REFRESH_TTL_MS = 30 * 24 * 3600 * 1000;

export const authService = {
  async login(phoneInput: string, password: string, ip?: string, userAgent?: string) {
    const phone = normalizeIndianPhoneLoose(phoneInput);
    // Uniform "invalid credentials" — never leak whether the format was bad
    // or the user simply doesn't exist.
    if (!phone) throw Errors.unauthorized('invalid credentials');
    const user = await userRepo.findByPhone(phone);
    if (!user) throw Errors.unauthorized('invalid credentials');
    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) throw Errors.unauthorized('invalid credentials');

    const rt = newRefreshToken();
    await refreshTokenRepo.create({
      userId: user.id,
      tokenHash: rt.hashed,
      ip,
      userAgent,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    return {
      user,
      refreshTokenPlain: rt.plain,
      jwtPayload: { sub: user.id, tenantId: user.tenantId, role: user.role as Role },
    };
  },

  async refresh(refreshPlain: string, ip?: string, userAgent?: string) {
    const hash = sha256(refreshPlain);
    const rec = await refreshTokenRepo.findByHash(hash);
    if (!rec) throw Errors.unauthorized('invalid refresh token');
    if (rec.revokedAt) throw Errors.unauthorized('refresh token revoked');
    if (rec.expiresAt.getTime() < Date.now()) throw Errors.unauthorized('refresh token expired');

    await refreshTokenRepo.revoke(rec.id);

    const user = await userRepo.findById(await userTenantId(rec.userId), rec.userId);
    if (!user) throw Errors.unauthorized('user gone');

    const next = newRefreshToken();
    await refreshTokenRepo.create({
      userId: user.id,
      tokenHash: next.hashed,
      ip,
      userAgent,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    return {
      user,
      refreshTokenPlain: next.plain,
      jwtPayload: { sub: user.id, tenantId: user.tenantId, role: user.role as Role },
    };
  },

  async logout(refreshPlain: string | undefined) {
    if (!refreshPlain) return;
    const rec = await refreshTokenRepo.findByHash(sha256(refreshPlain));
    if (rec && !rec.revokedAt) await refreshTokenRepo.revoke(rec.id);
  },

  hashPassword,
};

async function userTenantId(userId: string): Promise<string> {
  const { prisma } = await import('../prisma.js');
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) throw Errors.unauthorized('user gone');
  return u.tenantId;
}

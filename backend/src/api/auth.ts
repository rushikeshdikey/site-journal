import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { env } from '../config/env.js';
import { authService } from '../services/auth.service.js';
import { writeAudit } from '../services/audit.service.js';
import { safeJson } from '../lib/json.js';
import { getSession } from '../plugins/auth-helpers.js';

const REFRESH_COOKIE = 'sj_refresh';
const REFRESH_MAX_AGE = 30 * 24 * 3600;

// Any format is accepted here — the service normalizes and, on failure,
// returns a generic "invalid credentials" without leaking format hints.
const LoginBody = z.object({
  phone: z.string().trim().min(1).max(30),
  password: z.string().min(1),
});

// Stricter than global limit — brute-force protection for auth endpoints.
const AUTH_RATE = {
  rateLimit: { max: 10, timeWindow: '1 minute' as const },
} as const;

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post('/login', { config: AUTH_RATE }, async (req, reply) => {
    const body = LoginBody.parse(req.body);
    const { user, refreshTokenPlain, jwtPayload } = await authService.login(
      body.phone,
      body.password,
      req.ip,
      req.headers['user-agent'] as string | undefined,
    );
    const accessToken = await reply.jwtSign(jwtPayload);
    reply.setCookie(REFRESH_COOKIE, refreshTokenPlain, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.REFRESH_COOKIE_SECURE,
      path: '/api/auth',
      maxAge: REFRESH_MAX_AGE,
    });
    await writeAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: 'auth.login',
      entityType: 'user',
      entityId: user.id,
      req,
    });
    return safeJson({
      accessToken,
      user: userDto(user),
    });
  });

  app.post('/refresh', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const rt = req.cookies[REFRESH_COOKIE];
    if (!rt) return reply.status(401).send({ error: 'no refresh cookie', code: 'unauthorized' });
    const { user, refreshTokenPlain, jwtPayload } = await authService.refresh(
      rt,
      req.ip,
      req.headers['user-agent'] as string | undefined,
    );
    const accessToken = await reply.jwtSign(jwtPayload);
    reply.setCookie(REFRESH_COOKIE, refreshTokenPlain, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.REFRESH_COOKIE_SECURE,
      path: '/api/auth',
      maxAge: REFRESH_MAX_AGE,
    });
    return safeJson({ accessToken, user: userDto(user) });
  });

  app.post('/logout', async (req, reply) => {
    const rt = req.cookies[REFRESH_COOKIE];
    await authService.logout(rt);
    reply.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    const s = req.user as unknown as { sub?: string; tenantId?: string } | undefined;
    if (s?.sub && s?.tenantId) {
      await writeAudit({
        tenantId: s.tenantId,
        actorId: s.sub,
        action: 'auth.logout',
        entityType: 'user',
        entityId: s.sub,
        req,
      });
    }
    return { ok: true };
  });

  app.get('/me', async (req) => {
    const s = getSession(req);
    const { prisma } = await import('../prisma.js');
    const user = await prisma.user.findFirstOrThrow({
      where: { id: s.sub, tenantId: s.tenantId },
    });
    return safeJson({ user: userDto(user) });
  });
};

function userDto(u: {
  id: string;
  tenantId: string;
  phone: string;
  email: string | null;
  name: string;
  role: string;
  createdAt: Date;
}) {
  return {
    id: u.id,
    tenantId: u.tenantId,
    phone: u.phone,
    email: u.email,
    name: u.name,
    role: u.role,
    createdAt: u.createdAt,
  };
}

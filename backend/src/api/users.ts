import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { userRepo } from '../repositories/user.repo.js';
import { siteRepo } from '../repositories/site.repo.js';
import { authService } from '../services/auth.service.js';
import { writeAudit } from '../services/audit.service.js';
import { getSession, requireRole } from '../plugins/auth-helpers.js';
import { Errors } from '../lib/errors.js';
import { safeJson } from '../lib/json.js';
import { Role } from '@site-journal/common';

const CreateBody = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  role: z.enum([Role.Owner, Role.Supervisor]),
  password: z.string().min(8).max(200),
  siteIds: z.array(z.string().uuid()).optional(),
});

export const userRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', async (req) => {
    const s = requireRole(req, ['owner']);
    const users = await userRepo.listByTenant(s.tenantId);
    return safeJson({
      users: users.map(({ passwordHash: _pw, ...rest }) => rest),
    });
  });

  app.post('/', async (req) => {
    const s = requireRole(req, ['owner']);
    const body = CreateBody.parse(req.body);
    const existing = await userRepo.findByEmail(body.email);
    if (existing) throw Errors.conflict('email already exists');
    const passwordHash = await authService.hashPassword(body.password);
    const user = await userRepo.create({
      tenantId: s.tenantId,
      email: body.email,
      name: body.name,
      role: body.role,
      passwordHash,
    });
    if (body.siteIds) {
      for (const siteId of body.siteIds) {
        await siteRepo.assignUser(s.tenantId, siteId, user.id);
      }
    }
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'user.create',
      entityType: 'user',
      entityId: user.id,
      payload: { email: user.email, role: user.role, siteIds: body.siteIds ?? [] },
      req,
    });
    const { passwordHash: _drop, ...safe } = user;
    return safeJson({ user: safe });
  });

  app.get('/me', async (req) => {
    const s = getSession(req);
    const user = await userRepo.findById(s.tenantId, s.sub);
    if (!user) throw Errors.unauthorized();
    const { passwordHash: _drop, ...safe } = user;
    return safeJson({ user: safe });
  });

  const PatchBody = z.object({
    name: z.string().min(1).max(120).optional(),
    role: z.enum([Role.Owner, Role.Supervisor]).optional(),
    password: z.string().min(8).max(200).optional(),
  });

  app.patch('/:id', async (req) => {
    const s = requireRole(req, ['owner']);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const body = PatchBody.parse(req.body);
    const target = await userRepo.findById(s.tenantId, id);
    if (!target) throw Errors.notFound('user');
    const patch: { name?: string; role?: 'owner' | 'supervisor'; passwordHash?: string } = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.role !== undefined) patch.role = body.role;
    if (body.password !== undefined) patch.passwordHash = await authService.hashPassword(body.password);
    const user = await userRepo.update(id, patch);
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'user.update',
      entityType: 'user',
      entityId: id,
      payload: { name: body.name, role: body.role, passwordChanged: body.password !== undefined },
      req,
    });
    const { passwordHash: _drop, ...safe } = user;
    return safeJson({ user: safe });
  });
};

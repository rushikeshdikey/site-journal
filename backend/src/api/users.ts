import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { userRepo } from '../repositories/user.repo.js';
import { siteRepo } from '../repositories/site.repo.js';
import { authService } from '../services/auth.service.js';
import { writeAudit } from '../services/audit.service.js';
import { getSession, requireRole } from '../plugins/auth-helpers.js';
import { Errors } from '../lib/errors.js';
import { normalizeIndianPhone } from '../lib/phone.js';
import { safeJson } from '../lib/json.js';
import { Role } from '@site-journal/common';

const CreateBody = z.object({
  phone: z.string().trim().min(1).max(30),
  email: z.string().email().nullish(),
  name: z.string().min(1).max(120),
  role: z.enum([Role.Owner, Role.Supervisor]),
  password: z.string().min(8).max(200),
  siteIds: z.array(z.string().uuid()).optional(),
});

const PatchBody = z.object({
  name: z.string().min(1).max(120).optional(),
  phone: z.string().trim().min(1).max(30).optional(),
  email: z.string().email().nullish(),
  role: z.enum([Role.Owner, Role.Supervisor]).optional(),
  password: z.string().min(8).max(200).optional(),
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
    let phone: string;
    try {
      phone = normalizeIndianPhone(body.phone);
    } catch {
      throw Errors.validation('invalid Indian mobile number');
    }
    const existingByPhone = await userRepo.findByPhone(phone);
    if (existingByPhone) throw Errors.conflict('phone already in use');
    if (body.email) {
      const existingByEmail = await userRepo.findByEmail(body.email);
      if (existingByEmail) throw Errors.conflict('email already in use');
    }
    const passwordHash = await authService.hashPassword(body.password);
    const user = await userRepo.create({
      tenantId: s.tenantId,
      phone,
      email: body.email ?? null,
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
      payload: { phone: user.phone, email: user.email, role: user.role, siteIds: body.siteIds ?? [] },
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

  app.patch('/:id', async (req) => {
    const s = requireRole(req, ['owner']);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const body = PatchBody.parse(req.body);
    const target = await userRepo.findById(s.tenantId, id);
    if (!target) throw Errors.notFound('user');
    const patch: {
      name?: string;
      phone?: string;
      email?: string | null;
      role?: 'owner' | 'supervisor';
      passwordHash?: string;
    } = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.role !== undefined) patch.role = body.role;
    if (body.email !== undefined) patch.email = body.email;
    if (body.phone !== undefined) {
      let normalized: string;
      try {
        normalized = normalizeIndianPhone(body.phone);
      } catch {
        throw Errors.validation('invalid Indian mobile number');
      }
      const clash = await userRepo.findByPhone(normalized);
      if (clash && clash.id !== id) throw Errors.conflict('phone already in use');
      patch.phone = normalized;
    }
    if (body.password !== undefined) patch.passwordHash = await authService.hashPassword(body.password);
    const user = await userRepo.update(id, patch);
    await writeAudit({
      tenantId: s.tenantId,
      actorId: s.sub,
      action: 'user.update',
      entityType: 'user',
      entityId: id,
      payload: {
        name: body.name,
        role: body.role,
        phoneChanged: body.phone !== undefined,
        emailChanged: body.email !== undefined,
        passwordChanged: body.password !== undefined,
      },
      req,
    });
    const { passwordHash: _drop, ...safe } = user;
    return safeJson({ user: safe });
  });
};

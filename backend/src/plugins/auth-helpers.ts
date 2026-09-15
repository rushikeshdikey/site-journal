import type { FastifyRequest } from 'fastify';
import type { Role } from '@site-journal/common';
import { Errors } from '../lib/errors.js';

export function getSession(req: FastifyRequest): { sub: string; tenantId: string; role: Role } {
  const u = req.user as unknown as { sub: string; tenantId: string; role: Role } | undefined;
  if (!u) throw Errors.unauthorized();
  return u;
}

export function requireRole(req: FastifyRequest, roles: Role[]): { sub: string; tenantId: string; role: Role } {
  const s = getSession(req);
  if (!roles.includes(s.role)) throw Errors.forbidden(`role ${s.role} not permitted`);
  return s;
}

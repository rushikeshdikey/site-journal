import type { FastifyRequest } from 'fastify';
import { prisma } from '../prisma.js';

interface AuditParams {
  tenantId: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  payload?: unknown;
  req?: FastifyRequest;
}

export async function writeAudit(p: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: p.tenantId,
        actorId: p.actorId ?? null,
        action: p.action,
        entityType: p.entityType,
        entityId: p.entityId,
        payload: p.payload as never,
        ip: p.req?.ip ?? null,
        userAgent: (p.req?.headers['user-agent'] as string | undefined) ?? null,
      },
    });
  } catch (err) {
    // Never fail the request because the audit write failed.
    // eslint-disable-next-line no-console
    console.error('audit_write_failed', err);
  }
}

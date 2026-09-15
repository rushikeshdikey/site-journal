import type { FastifyInstance } from 'fastify';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';

export interface Seeded {
  tenantId: string;
  owner: { id: string; token: string };
  supervisor: { id: string; token: string };
  siteA: string;
  siteB: string;
  itemCementId: string;
  itemSteelId: string;
}

const argonOpts = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
} as const;

export async function seedTenant(app: FastifyInstance): Promise<Seeded> {
  const { prisma } = await import('../src/prisma.js');

  const tenant = await prisma.tenant.create({
    data: { id: randomUUID(), name: `Test Tenant ${Date.now()}` },
  });

  const [ownerHash, supHash] = await Promise.all([
    argon2.hash('ownerpw1', argonOpts),
    argon2.hash('superpw1', argonOpts),
  ]);

  const ownerPhone = randomIndianPhone();
  const supPhone = randomIndianPhone();
  const owner = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      phone: ownerPhone,
      email: `owner-${tenant.id}@t.test`,
      name: 'Owner',
      role: 'owner',
      passwordHash: ownerHash,
    },
  });
  const supervisor = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      phone: supPhone,
      email: `sup-${tenant.id}@t.test`,
      name: 'Supervisor',
      role: 'supervisor',
      passwordHash: supHash,
    },
  });

  const siteA = await prisma.site.create({
    data: { tenantId: tenant.id, code: 'ST-A', name: 'Site A' },
  });
  const siteB = await prisma.site.create({
    data: { tenantId: tenant.id, code: 'ST-B', name: 'Site B' },
  });

  await prisma.siteAssignment.createMany({
    data: [
      { tenantId: tenant.id, siteId: siteA.id, userId: supervisor.id },
      { tenantId: tenant.id, siteId: siteB.id, userId: supervisor.id },
    ],
  });

  const cement = await prisma.materialItem.create({
    data: { tenantId: tenant.id, name: 'OPC 53 Cement', unit: 'bags', varianceNormBps: 200 },
  });
  const steel = await prisma.materialItem.create({
    data: { tenantId: tenant.id, name: 'TMT Fe500D 12mm', unit: 'mt', varianceNormBps: 300 },
  });

  async function tokenFor(userId: string, role: string): Promise<string> {
    return app.jwt.sign({ sub: userId, tenantId: tenant.id, role } as never);
  }

  return {
    tenantId: tenant.id,
    owner: { id: owner.id, token: await tokenFor(owner.id, 'owner') },
    supervisor: { id: supervisor.id, token: await tokenFor(supervisor.id, 'supervisor') },
    siteA: siteA.id,
    siteB: siteB.id,
    itemCementId: cement.id,
    itemSteelId: steel.id,
  };
}

export async function apiJson<T>(
  app: FastifyInstance,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT',
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  const res = await app.inject({
    method,
    url: path,
    headers,
    payload: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = res.payload;
  const parsed = text ? (JSON.parse(text) as T) : (undefined as unknown as T);
  return { status: res.statusCode, body: parsed };
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Generate a unique +91XXXXXXXXXX starting with 9 for each test user. */
function randomIndianPhone(): string {
  const nineDigits = Math.floor(100_000_000 + Math.random() * 900_000_000)
    .toString()
    .padStart(9, '0');
  return `+919${nineDigits}`;
}

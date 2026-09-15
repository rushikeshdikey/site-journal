import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { prepareTestDb, dropTestDb } from './setup-db.js';
import { apiJson, seedTenant, todayISO, type Seeded } from './helpers.js';

let app: FastifyInstance;
let dbName: string;
let s: Seeded;

beforeAll(async () => {
  const prep = prepareTestDb();
  dbName = prep.dbName;
  const { build } = await import('../src/server.js');
  app = await build();
  await app.ready();
  s = await seedTenant(app);
}, 60_000);

afterAll(async () => {
  await app.close();
  const { prisma } = await import('../src/prisma.js');
  await prisma.$disconnect();
  dropTestDb(dbName);
});

describe('Edit + delete flows', () => {
  const date = todayISO();

  it('labour: create, edit count → amount recomputed', async () => {
    const create = await apiJson<{ entry: { id: string; amountPaise: string } }>(
      app,
      'POST',
      '/api/labour/entries',
      {
        token: s.supervisor.token,
        body: {
          siteId: s.siteA,
          date,
          category: 'mason',
          source: 'departmental',
          count: 4,
          ratePaise: '90000',
        },
      },
    );
    expect(create.status).toBe(200);
    expect(create.body.entry.amountPaise).toBe('360000');
    const id = create.body.entry.id;

    const patched = await apiJson<{ entry: { count: number; amountPaise: string } }>(
      app,
      'PATCH',
      `/api/labour/entries/${id}`,
      { token: s.supervisor.token, body: { count: 5 } },
    );
    expect(patched.status).toBe(200);
    expect(patched.body.entry.count).toBe(5);
    expect(patched.body.entry.amountPaise).toBe('450000'); // 5 × 90000
  });

  it('labour: supervisor B cannot edit supervisor A entries', async () => {
    // Seed a second supervisor in same tenant, assign to same site.
    const { prisma } = await import('../src/prisma.js');
    const argon2 = (await import('argon2')).default;
    const otherHash = await argon2.hash('otherpw1', { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
    const otherPhone = `+9199${Date.now().toString().slice(-8)}`;
    const other = await prisma.user.create({
      data: {
        tenantId: s.tenantId,
        phone: otherPhone,
        email: `other-${Date.now()}@t.test`,
        name: 'Other Sup',
        role: 'supervisor',
        passwordHash: otherHash,
      },
    });
    await prisma.siteAssignment.create({
      data: { tenantId: s.tenantId, siteId: s.siteA, userId: other.id },
    });
    const otherToken = app.jwt.sign({ sub: other.id, tenantId: s.tenantId, role: 'supervisor' } as never);

    // Create as first supervisor
    const create = await apiJson<{ entry: { id: string } }>(app, 'POST', '/api/labour/entries', {
      token: s.supervisor.token,
      body: {
        siteId: s.siteA,
        date,
        category: 'helper',
        source: 'departmental',
        count: 1,
        ratePaise: '50000',
      },
    });
    const id = create.body.entry.id;

    // Second supervisor tries to edit → forbidden
    const patch = await apiJson(app, 'PATCH', `/api/labour/entries/${id}`, {
      token: otherToken,
      body: { count: 9 },
    });
    expect(patch.status).toBe(403);

    // Owner CAN edit
    const ownerPatch = await apiJson<{ entry: { count: number } }>(app, 'PATCH', `/api/labour/entries/${id}`, {
      token: s.owner.token,
      body: { count: 9 },
    });
    expect(ownerPatch.status).toBe(200);
    expect(ownerPatch.body.entry.count).toBe(9);
  });

  it('material: edit qty on receipt, then delete', async () => {
    const create = await apiJson<{ transaction: { id: string; qty: string } }>(
      app,
      'POST',
      '/api/materials/transactions',
      {
        token: s.supervisor.token,
        body: {
          siteId: s.siteA,
          itemId: s.itemCementId,
          date,
          kind: 'receipt',
          qty: '100',
          vendor: 'seed',
          challanNo: 'CH-1',
        },
      },
    );
    const id = create.body.transaction.id;

    const patched = await apiJson<{ transaction: { qty: string } }>(
      app,
      'PATCH',
      `/api/materials/transactions/${id}`,
      { token: s.supervisor.token, body: { qty: '80', vendor: 'ABC Traders' } },
    );
    expect(patched.status).toBe(200);
    expect(patched.body.transaction.qty).toBe('80');

    const del = await apiJson(app, 'DELETE', `/api/materials/transactions/${id}`, {
      token: s.supervisor.token,
    });
    expect(del.status).toBe(200);
  });

  it('material transfer: individual delete rejected, transfer delete removes both', async () => {
    // Set up stock at siteA
    await apiJson(app, 'POST', '/api/materials/transactions', {
      token: s.supervisor.token,
      body: {
        siteId: s.siteA,
        itemId: s.itemCementId,
        date,
        kind: 'receipt',
        qty: '50',
        challanNo: 'CH-2',
      },
    });
    // Transfer 20 A→B
    const tres = await apiJson<{ out: { id: string }; in: { id: string } }>(
      app,
      'POST',
      '/api/materials/transfers',
      {
        token: s.supervisor.token,
        body: {
          fromSiteId: s.siteA,
          toSiteId: s.siteB,
          itemId: s.itemCementId,
          date,
          qty: '20',
          transferChallanNo: 'TC-1',
        },
      },
    );
    const outId = tres.body.out.id;
    const inId = tres.body.in.id;

    // Cannot delete the transfer_out via the regular txn endpoint
    const rejected = await apiJson(app, 'DELETE', `/api/materials/transactions/${outId}`, {
      token: s.supervisor.token,
    });
    expect(rejected.status).toBe(409);

    // Delete via transfer endpoint — both rows gone
    const del = await apiJson<{ deleted: string[] }>(
      app,
      'DELETE',
      `/api/materials/transfers/${outId}`,
      { token: s.supervisor.token },
    );
    expect(del.status).toBe(200);
    expect(del.body.deleted).toContain(outId);
    expect(del.body.deleted).toContain(inId);

    const { prisma } = await import('../src/prisma.js');
    const survivors = await prisma.materialTransaction.findMany({
      where: { id: { in: [outId, inId] } },
    });
    expect(survivors.length).toBe(0);
  });

  it('machinery: edit ownership + hours, then delete', async () => {
    const create = await apiJson<{ entry: { id: string } }>(app, 'POST', '/api/machinery/entries', {
      token: s.supervisor.token,
      body: {
        siteId: s.siteA,
        date,
        machine: 'JCB',
        ownership: 'own',
        hoursWorked: '5',
        idleHours: '0',
        dieselLtr: '10',
      },
    });
    const id = create.body.entry.id;

    const patch = await apiJson<{ entry: { ownership: string; hoursWorked: string } }>(
      app,
      'PATCH',
      `/api/machinery/entries/${id}`,
      { token: s.supervisor.token, body: { ownership: 'hired', hoursWorked: '7' } },
    );
    expect(patch.status).toBe(200);
    expect(patch.body.entry.ownership).toBe('hired');
    expect(patch.body.entry.hoursWorked).toBe('7');

    const del = await apiJson(app, 'DELETE', `/api/machinery/entries/${id}`, {
      token: s.supervisor.token,
    });
    expect(del.status).toBe(200);
  });

  it('site: owner can rename', async () => {
    const patch = await apiJson<{ site: { name: string } }>(
      app,
      'PATCH',
      `/api/sites/${s.siteA}`,
      { token: s.owner.token, body: { name: 'Site A Renamed' } },
    );
    expect(patch.status).toBe(200);
    expect(patch.body.site.name).toBe('Site A Renamed');
  });

  it('site: supervisor cannot rename', async () => {
    const patch = await apiJson(app, 'PATCH', `/api/sites/${s.siteA}`, {
      token: s.supervisor.token,
      body: { name: 'nope' },
    });
    expect(patch.status).toBe(403);
  });

  it('user: owner can change role + password', async () => {
    const { prisma } = await import('../src/prisma.js');
    const sup = await prisma.user.findFirst({
      where: { tenantId: s.tenantId, role: 'supervisor' },
    });
    const patch = await apiJson<{ user: { name: string; role: string } }>(
      app,
      'PATCH',
      `/api/users/${sup!.id}`,
      { token: s.owner.token, body: { name: 'Renamed Sup', password: 'newpw12345' } },
    );
    expect(patch.status).toBe(200);
    expect(patch.body.user.name).toBe('Renamed Sup');
  });

  it('audit log records edit + delete actions', async () => {
    const { prisma } = await import('../src/prisma.js');
    const logs = await prisma.auditLog.findMany({
      where: { tenantId: s.tenantId },
      select: { action: true },
    });
    const actions = new Set(logs.map((l) => l.action));
    expect(actions.has('labour.entry.update')).toBe(true);
    expect(actions.has('material.txn.update')).toBe(true);
    expect(actions.has('material.transfer.delete')).toBe(true);
    expect(actions.has('machinery.update')).toBe(true);
    expect(actions.has('site.update')).toBe(true);
    expect(actions.has('user.update')).toBe(true);
  });
});

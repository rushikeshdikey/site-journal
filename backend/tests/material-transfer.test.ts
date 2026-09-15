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

describe('Material transfers', () => {
  const date = todayISO();

  it('rejects same source and destination', async () => {
    const res = await apiJson(app, 'POST', '/api/materials/transfers', {
      token: s.supervisor.token,
      body: {
        fromSiteId: s.siteA,
        toSiteId: s.siteA,
        itemId: s.itemCementId,
        date,
        qty: '10',
        transferChallanNo: 'TC-1',
      },
    });
    expect(res.status).toBe(422);
  });

  it('rejects when supervisor is not assigned to destination', async () => {
    // Create a third site with only the owner assigned.
    const { prisma } = await import('../src/prisma.js');
    const orphan = await prisma.site.create({
      data: { tenantId: s.tenantId, code: 'ORP', name: 'Orphan' },
    });
    // Give supervisor stock at siteA first.
    await apiJson(app, 'POST', '/api/materials/transactions', {
      token: s.supervisor.token,
      body: {
        siteId: s.siteA,
        itemId: s.itemCementId,
        date,
        kind: 'receipt',
        qty: '100',
        vendor: 'seed',
      },
    });
    const res = await apiJson(app, 'POST', '/api/materials/transfers', {
      token: s.supervisor.token,
      body: {
        fromSiteId: s.siteA,
        toSiteId: orphan.id,
        itemId: s.itemCementId,
        date,
        qty: '5',
        transferChallanNo: 'TC-2',
      },
    });
    expect(res.status).toBe(403);
  });

  it('rejects transfer larger than closing stock at source', async () => {
    // siteA has 100 (from previous test). Try to move 500.
    const res = await apiJson(app, 'POST', '/api/materials/transfers', {
      token: s.supervisor.token,
      body: {
        fromSiteId: s.siteA,
        toSiteId: s.siteB,
        itemId: s.itemCementId,
        date,
        qty: '500',
        transferChallanNo: 'TC-3',
      },
    });
    expect(res.status).toBe(409);
  });

  it('atomically moves stock from source to destination', async () => {
    // siteA current closing = 100 (from earlier receipt). Move 40 to siteB.
    const before = await apiJson<{ snapshots: Array<{ itemId: string; closingQty: string }> }>(
      app,
      'GET',
      `/api/materials/stock?siteId=${s.siteB}&asOf=${date}`,
      { token: s.supervisor.token },
    );
    const beforeB = before.body.snapshots.find((x) => x.itemId === s.itemCementId)?.closingQty ?? '0';

    const res = await apiJson<{
      transferChallanNo: string;
      out: { id: string; siteId: string; kind: string; qty: string; transferPeerSiteId: string };
      in: { id: string; siteId: string; kind: string; qty: string; transferPeerSiteId: string };
    }>(app, 'POST', '/api/materials/transfers', {
      token: s.supervisor.token,
      body: {
        fromSiteId: s.siteA,
        toSiteId: s.siteB,
        itemId: s.itemCementId,
        date,
        qty: '40',
        transferChallanNo: 'TC-4',
        remark: 'Diverted to BS-08 casting',
      },
    });
    expect(res.status).toBe(200);
    expect(res.body.out.kind).toBe('transfer_out');
    expect(res.body.in.kind).toBe('transfer_in');
    expect(res.body.out.siteId).toBe(s.siteA);
    expect(res.body.in.siteId).toBe(s.siteB);
    expect(res.body.out.transferPeerSiteId).toBe(s.siteB);
    expect(res.body.in.transferPeerSiteId).toBe(s.siteA);
    expect(res.body.transferChallanNo).toBe('TC-4');

    // Both stock snapshots reflect the move
    const [aAfter, bAfter] = await Promise.all([
      apiJson<{ snapshots: Array<{ itemId: string; closingQty: string; transferOutQty: string }> }>(
        app,
        'GET',
        `/api/materials/stock?siteId=${s.siteA}&asOf=${date}`,
        { token: s.supervisor.token },
      ),
      apiJson<{ snapshots: Array<{ itemId: string; closingQty: string; transferInQty: string }> }>(
        app,
        'GET',
        `/api/materials/stock?siteId=${s.siteB}&asOf=${date}`,
        { token: s.supervisor.token },
      ),
    ]);
    const rowA = aAfter.body.snapshots.find((x) => x.itemId === s.itemCementId)!;
    const rowB = bAfter.body.snapshots.find((x) => x.itemId === s.itemCementId)!;
    // siteA: 100 received - 40 transfer_out = 60
    expect(rowA.closingQty).toBe('60');
    expect(rowA.transferOutQty).toBe('40');
    // siteB: 0 + 40 transfer_in = 40
    expect(rowB.closingQty).toBe(String(Number(beforeB) + 40));
    expect(rowB.transferInQty).toBe('40');
  });

  it('records audit log with peer transaction id', async () => {
    const { prisma } = await import('../src/prisma.js');
    const log = await prisma.auditLog.findFirst({
      where: { tenantId: s.tenantId, action: 'material.transfer' },
      orderBy: { createdAt: 'desc' },
    });
    expect(log).not.toBeNull();
    expect(log!.payload).toMatchObject({
      fromSiteId: s.siteA,
      toSiteId: s.siteB,
      itemId: s.itemCementId,
      challanNo: 'TC-4',
    });
    expect(typeof (log!.payload as { peerTxnId: string }).peerTxnId).toBe('string');
  });
});

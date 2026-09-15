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

describe('Machinery', () => {
  const date = todayISO();

  it('supervisor cannot log machinery for an unassigned site', async () => {
    const { prisma } = await import('../src/prisma.js');
    const alien = await prisma.site.create({
      data: { tenantId: s.tenantId, code: 'ALN', name: 'Alien' },
    });
    const res = await apiJson(app, 'POST', '/api/machinery/entries', {
      token: s.supervisor.token,
      body: {
        siteId: alien.id,
        date,
        machine: 'JCB 3DX',
        ownership: 'hired',
        hoursWorked: '6',
        idleHours: '1',
        dieselLtr: '18',
      },
    });
    expect(res.status).toBe(403);
  });

  it('validates ownership enum + negative hours', async () => {
    const bad1 = await apiJson(app, 'POST', '/api/machinery/entries', {
      token: s.supervisor.token,
      body: {
        siteId: s.siteA,
        date,
        machine: 'JCB',
        ownership: 'rented',
        hoursWorked: '1',
        idleHours: '0',
        dieselLtr: '0',
      },
    });
    expect(bad1.status).toBe(422);

    const bad2 = await apiJson(app, 'POST', '/api/machinery/entries', {
      token: s.supervisor.token,
      body: {
        siteId: s.siteA,
        date,
        machine: 'JCB',
        ownership: 'own',
        hoursWorked: '-1',
        idleHours: '0',
        dieselLtr: '0',
      },
    });
    expect(bad2.status).toBe(422);
  });

  it('happy path — logs a machine and returns it in the list', async () => {
    const create = await apiJson<{ entry: { id: string; machine: string } }>(
      app,
      'POST',
      '/api/machinery/entries',
      {
        token: s.supervisor.token,
        body: {
          siteId: s.siteA,
          date,
          machine: 'JCB 3DX',
          ownership: 'hired',
          hoursWorked: '6',
          idleHours: '1',
          dieselLtr: '18',
        },
      },
    );
    expect(create.status).toBe(200);
    expect(create.body.entry.machine).toBe('JCB 3DX');

    // Second machine
    await apiJson(app, 'POST', '/api/machinery/entries', {
      token: s.supervisor.token,
      body: {
        siteId: s.siteA,
        date,
        machine: 'Mixer',
        ownership: 'own',
        hoursWorked: '4',
        idleHours: '0',
        dieselLtr: '5',
      },
    });

    const list = await apiJson<{
      entries: Array<{ machine: string }>;
      totalHours: string;
      totalDieselLtr: string;
    }>(app, 'GET', `/api/machinery/entries?siteId=${s.siteA}&from=${date}&to=${date}`, {
      token: s.supervisor.token,
    });
    expect(list.status).toBe(200);
    expect(list.body.entries.length).toBe(2);
    expect(list.body.totalHours).toBe('10');
    expect(list.body.totalDieselLtr).toBe('23');
  });
});

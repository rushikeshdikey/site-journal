import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { prepareTestDb, dropTestDb } from './setup-db.js';
import { apiJson } from './helpers.js';

let app: FastifyInstance;
let dbName: string;
let tenantId: string;
const password = 'testpw12345';
// Distinct phone per run — Random start avoids clashes when the suite reruns
// against a wiped DB that still has cached seeded rows in another test file.
const phone = `+919${Math.floor(100_000_000 + Math.random() * 900_000_000).toString().padStart(9, '0')}`;

beforeAll(async () => {
  const prep = prepareTestDb();
  dbName = prep.dbName;
  const { build } = await import('../src/server.js');
  app = await build();
  await app.ready();

  const { prisma } = await import('../src/prisma.js');
  const tenant = await prisma.tenant.create({
    data: { id: randomUUID(), name: `Phone-login tenant ${Date.now()}` },
  });
  tenantId = tenant.id;
  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
  await prisma.user.create({
    data: {
      tenantId,
      phone,
      email: `phone-${Date.now()}@t.test`,
      name: 'Phone User',
      role: 'supervisor',
      passwordHash,
    },
  });
}, 60_000);

afterAll(async () => {
  await app.close();
  const { prisma } = await import('../src/prisma.js');
  await prisma.$disconnect();
  dropTestDb(dbName);
});

describe('Phone login normalization', () => {
  it('accepts bare 10-digit form', async () => {
    const bare = phone.replace('+91', '');
    const res = await apiJson<{ accessToken: string }>(app, 'POST', '/api/auth/login', {
      body: { phone: bare, password },
    });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it('accepts +91 prefix + spaces', async () => {
    const spaced = `+91 ${phone.slice(3, 8)} ${phone.slice(8)}`;
    const res = await apiJson<{ accessToken: string }>(app, 'POST', '/api/auth/login', {
      body: { phone: spaced, password },
    });
    expect(res.status).toBe(200);
  });

  it('rejects bogus format with generic 401', async () => {
    const res = await apiJson<{ error: string }>(app, 'POST', '/api/auth/login', {
      body: { phone: 'not-a-phone', password },
    });
    expect(res.status).toBe(401);
    // No hint about which failed — must look like a bad password.
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('rejects wrong password with generic 401', async () => {
    const res = await apiJson<{ error: string }>(app, 'POST', '/api/auth/login', {
      body: { phone, password: 'wrong-password' },
    });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('rejects unknown phone with generic 401', async () => {
    const res = await apiJson<{ error: string }>(app, 'POST', '/api/auth/login', {
      body: { phone: '9111111111', password },
    });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });
});

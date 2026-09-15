import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const argonOpts = {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  } as const;

  const tenant = await prisma.tenant.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'A N Building Solutions',
    },
  });

  const users = [
    { email: 'owner@anbuild.test', name: 'Rakesh (Owner)', role: 'owner', password: 'owner123' },
    {
      email: 'supervisor@anbuild.test',
      name: 'Manoj (Supervisor)',
      role: 'supervisor',
      password: 'supervisor123',
    },
  ];

  // Best-effort cleanup: remove the previously-seeded director user if it exists.
  await prisma.user
    .deleteMany({ where: { tenantId: tenant.id, email: 'director@anbuild.test' } })
    .catch(() => {
      /* ignore */
    });

  const userRecords: { id: string; role: string }[] = [];
  for (const u of users) {
    const hash = await argon2.hash(u.password, argonOpts);
    const rec = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant.id, email: u.email } },
      update: { name: u.name, role: u.role, passwordHash: hash },
      create: {
        tenantId: tenant.id,
        email: u.email,
        name: u.name,
        role: u.role,
        passwordHash: hash,
      },
    });
    userRecords.push({ id: rec.id, role: rec.role });
  }

  const siteData = [
    { code: 'BS-07', name: 'Nagpur Wardha Road Depot', address: 'Wardha Road, Nagpur' },
    { code: 'BS-08', name: 'Amravati Bus Terminal', address: 'Amravati' },
    { code: 'BS-09', name: 'Akola Depot Modernization', address: 'Akola' },
  ];
  const sites = [] as { id: string; code: string }[];
  for (const s of siteData) {
    const site = await prisma.site.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: s.code } },
      update: { name: s.name, address: s.address },
      create: {
        tenantId: tenant.id,
        code: s.code,
        name: s.name,
        address: s.address,
        budgetPaise: 250_000_000_00n, // ₹2.5 Cr per site (paise)
        imprestLimitPaise: 25_000_00n,
      },
    });
    sites.push({ id: site.id, code: site.code });
  }

  // Assign supervisor to BS-07 and BS-08.
  const supervisor = userRecords.find((u) => u.role === 'supervisor')!;
  for (const s of sites.slice(0, 2)) {
    await prisma.siteAssignment.upsert({
      where: { siteId_userId: { siteId: s.id, userId: supervisor.id } },
      update: {},
      create: { tenantId: tenant.id, siteId: s.id, userId: supervisor.id },
    });
  }

  const items = [
    { name: 'OPC 53 Cement', unit: 'bags', varianceNormBps: 200 },
    { name: 'TMT Fe500D 8mm', unit: 'mt', varianceNormBps: 300 },
    { name: 'TMT Fe500D 12mm', unit: 'mt', varianceNormBps: 300 },
    { name: 'Coarse Aggregate 20mm', unit: 'cum', varianceNormBps: 500 },
    { name: 'M-Sand', unit: 'cum', varianceNormBps: 500 },
    { name: 'RMC M25', unit: 'cum', varianceNormBps: 200 },
    { name: 'Binding Wire', unit: 'kg', varianceNormBps: 500 },
    { name: 'Shuttering Ply 12mm', unit: 'nos', varianceNormBps: 500 },
  ];
  for (const it of items) {
    await prisma.materialItem.upsert({
      where: { tenantId_name: { tenantId: tenant.id, name: it.name } },
      update: { unit: it.unit, varianceNormBps: it.varianceNormBps },
      create: {
        tenantId: tenant.id,
        name: it.name,
        unit: it.unit,
        varianceNormBps: it.varianceNormBps,
      },
    });
  }

  // Seed one opening-stock transaction per (site, item) so stock snapshots have data.
  const materialItems = await prisma.materialItem.findMany({ where: { tenantId: tenant.id } });
  const openingBySite: Record<string, Record<string, number>> = {
    'BS-07': {
      'OPC 53 Cement': 50,
      'TMT Fe500D 12mm': 3,
      'Coarse Aggregate 20mm': 20,
      'M-Sand': 15,
    },
    'BS-08': {
      'OPC 53 Cement': 30,
      'TMT Fe500D 8mm': 2,
      'Coarse Aggregate 20mm': 12,
    },
  };
  const openingDate = new Date();
  openingDate.setUTCHours(0, 0, 0, 0);
  openingDate.setUTCDate(openingDate.getUTCDate() - 3);

  for (const site of sites) {
    const map = openingBySite[site.code];
    if (!map) continue;
    for (const it of materialItems) {
      const qty = map[it.name];
      if (!qty) continue;
      // Delete any prior opening seed to keep this idempotent.
      await prisma.materialTransaction.deleteMany({
        where: {
          tenantId: tenant.id,
          siteId: site.id,
          itemId: it.id,
          kind: 'opening',
        },
      });
      await prisma.materialTransaction.create({
        data: {
          tenantId: tenant.id,
          siteId: site.id,
          itemId: it.id,
          date: openingDate,
          kind: 'opening',
          qty: qty.toString(),
          remark: 'seed opening balance',
          enteredById: supervisor.id,
        },
      });
    }
  }

  // eslint-disable-next-line no-console
  console.log('✓ seed done — tenant %s, %d sites, %d users, %d items', tenant.name, sites.length, users.length, items.length);
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

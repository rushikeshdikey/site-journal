import { labourRepo } from '../repositories/labour.repo.js';
import { siteRepo } from '../repositories/site.repo.js';
import { D } from '../lib/decimal.js';
import { Errors } from '../lib/errors.js';
import { assertCanMutate } from '../lib/access.js';
import { parseISODate } from '../lib/dates.js';

export const labourService = {
  async createEntry(input: {
    tenantId: string;
    siteId: string;
    dprId?: string | null;
    date: string;
    category: string;
    source: string;
    count: number;
    ratePaise: string;
    contractorName?: string | null;
    remark?: string | null;
    createdById: string;
    actorRole: string;
  }) {
    const site = await siteRepo.findById(input.tenantId, input.siteId);
    if (!site) throw Errors.notFound('site');
    if (
      !(await siteRepo.userHasAccess(input.tenantId, input.createdById, input.siteId, input.actorRole))
    ) {
      throw Errors.forbidden('not assigned to site');
    }
    if (input.count <= 0) throw Errors.validation('count must be > 0');
    const rate = BigInt(input.ratePaise);
    if (rate < 0n) throw Errors.validation('rate must be >= 0');
    const amount = BigInt(input.count) * rate;

    return labourRepo.createEntry({
      tenantId: input.tenantId,
      siteId: input.siteId,
      dprId: input.dprId ?? null,
      date: parseISODate(input.date),
      category: input.category,
      source: input.source,
      count: input.count,
      ratePaise: rate,
      amountPaise: amount,
      contractorName: input.contractorName ?? null,
      remark: input.remark ?? null,
      createdById: input.createdById,
    });
  },

  async listEntries(
    tenantId: string,
    filter: { siteId?: string; from?: string; to?: string; dprId?: string },
  ) {
    const entries = await labourRepo.listEntries(tenantId, {
      siteId: filter.siteId,
      dprId: filter.dprId,
      from: filter.from ? parseISODate(filter.from) : undefined,
      to: filter.to ? parseISODate(filter.to) : undefined,
    });
    const totalAmountPaise = entries.reduce((acc, e) => acc + e.amountPaise, 0n);
    return { entries, totalAmountPaise };
  },

  async createContractorBill(input: {
    tenantId: string;
    siteId: string;
    billNo: string;
    weekStart: string;
    contractor: string;
    workItem: string;
    unit: string;
    qty: string;
    ratePaise: string;
    measuredBy?: string | null;
    certifiedBy?: string | null;
    actorId: string;
    actorRole: string;
  }) {
    const site = await siteRepo.findById(input.tenantId, input.siteId);
    if (!site) throw Errors.notFound('site');
    if (!(await siteRepo.userHasAccess(input.tenantId, input.actorId, input.siteId, input.actorRole))) {
      throw Errors.forbidden('not assigned to site');
    }
    const qty = new D(input.qty);
    const rate = BigInt(input.ratePaise);
    if (qty.lte(0)) throw Errors.validation('qty must be > 0');
    if (rate < 0n) throw Errors.validation('rate must be >= 0');
    // amount = qty * rate paise. Round to nearest paise.
    const amount = BigInt(qty.mul(rate.toString()).round().toString());

    return labourRepo.createContractorBill({
      tenantId: input.tenantId,
      siteId: input.siteId,
      billNo: input.billNo,
      weekStart: parseISODate(input.weekStart),
      contractor: input.contractor,
      workItem: input.workItem,
      unit: input.unit,
      qty,
      ratePaise: rate,
      amountPaise: amount,
      measuredBy: input.measuredBy ?? null,
      certifiedBy: input.certifiedBy ?? null,
    });
  },

  async listContractorBills(
    tenantId: string,
    filter: { siteId?: string; from?: string; to?: string },
  ) {
    const bills = await labourRepo.listContractorBills(tenantId, {
      siteId: filter.siteId,
      from: filter.from ? parseISODate(filter.from) : undefined,
      to: filter.to ? parseISODate(filter.to) : undefined,
    });
    const totalAmountPaise = bills.reduce((acc, b) => acc + b.amountPaise, 0n);
    return { bills, totalAmountPaise };
  },

  async updateEntry(input: {
    tenantId: string;
    id: string;
    actorId: string;
    actorRole: string;
    patch: {
      category?: string;
      source?: string;
      count?: number;
      ratePaise?: string;
      contractorName?: string | null;
      remark?: string | null;
    };
  }) {
    const row = await labourRepo.findEntry(input.tenantId, input.id);
    if (!row) throw Errors.notFound('labour entry');
    assertCanMutate(input.actorRole, input.actorId, row.createdById);

    const patch: Parameters<typeof labourRepo.updateEntry>[1] = {};
    if (input.patch.category !== undefined) patch.category = input.patch.category;
    if (input.patch.source !== undefined) patch.source = input.patch.source;
    if (input.patch.contractorName !== undefined) patch.contractorName = input.patch.contractorName;
    if (input.patch.remark !== undefined) patch.remark = input.patch.remark;

    const nextCount = input.patch.count ?? row.count;
    const nextRate = input.patch.ratePaise !== undefined ? BigInt(input.patch.ratePaise) : row.ratePaise;
    if (nextCount <= 0) throw Errors.validation('count must be > 0');
    if (nextRate < 0n) throw Errors.validation('rate must be >= 0');
    if (input.patch.count !== undefined || input.patch.ratePaise !== undefined) {
      patch.count = nextCount;
      patch.ratePaise = nextRate;
      patch.amountPaise = BigInt(nextCount) * nextRate;
    }
    return labourRepo.updateEntry(input.id, patch);
  },

  async deleteEntry(input: {
    tenantId: string;
    id: string;
    actorId: string;
    actorRole: string;
  }) {
    const row = await labourRepo.findEntry(input.tenantId, input.id);
    if (!row) throw Errors.notFound('labour entry');
    assertCanMutate(input.actorRole, input.actorId, row.createdById);
    await labourRepo.deleteEntry(input.id);
    return row;
  },

  async updateContractorBill(input: {
    tenantId: string;
    id: string;
    actorRole: string;
    patch: {
      contractor?: string;
      workItem?: string;
      unit?: string;
      qty?: string;
      ratePaise?: string;
      measuredBy?: string | null;
      certifiedBy?: string | null;
    };
  }) {
    const row = await labourRepo.findContractorBill(input.tenantId, input.id);
    if (!row) throw Errors.notFound('contractor bill');
    // Contractor bills don't have createdById — restrict edits to owner only.
    if (input.actorRole !== 'owner') throw Errors.forbidden('owner only');

    const patch: Parameters<typeof labourRepo.updateContractorBill>[1] = {};
    if (input.patch.contractor !== undefined) patch.contractor = input.patch.contractor;
    if (input.patch.workItem !== undefined) patch.workItem = input.patch.workItem;
    if (input.patch.unit !== undefined) patch.unit = input.patch.unit;
    if (input.patch.measuredBy !== undefined) patch.measuredBy = input.patch.measuredBy;
    if (input.patch.certifiedBy !== undefined) patch.certifiedBy = input.patch.certifiedBy;

    const nextQty = input.patch.qty !== undefined ? new D(input.patch.qty) : (row.qty as unknown as InstanceType<typeof D>);
    const nextRate = input.patch.ratePaise !== undefined ? BigInt(input.patch.ratePaise) : row.ratePaise;
    if (nextQty.lte(0)) throw Errors.validation('qty must be > 0');
    if (nextRate < 0n) throw Errors.validation('rate must be >= 0');
    if (input.patch.qty !== undefined || input.patch.ratePaise !== undefined) {
      patch.qty = nextQty;
      patch.ratePaise = nextRate;
      patch.amountPaise = BigInt(nextQty.mul(nextRate.toString()).round().toString());
    }
    return labourRepo.updateContractorBill(input.id, patch);
  },

  async deleteContractorBill(input: { tenantId: string; id: string; actorRole: string }) {
    if (input.actorRole !== 'owner') throw Errors.forbidden('owner only');
    const row = await labourRepo.findContractorBill(input.tenantId, input.id);
    if (!row) throw Errors.notFound('contractor bill');
    await labourRepo.deleteContractorBill(input.id);
    return row;
  },
};

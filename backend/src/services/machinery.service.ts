import { machineryRepo } from '../repositories/machinery.repo.js';
import { siteRepo } from '../repositories/site.repo.js';
import { D } from '../lib/decimal.js';
import { Errors } from '../lib/errors.js';
import { assertCanMutate } from '../lib/access.js';
import { parseISODate } from '../lib/dates.js';

export const machineryService = {
  async createEntry(input: {
    tenantId: string;
    siteId: string;
    date: string;
    machine: string;
    ownership: string;
    hoursWorked: string;
    idleHours: string;
    dieselLtr: string;
    remark?: string | null;
    createdById: string;
    actorRole: string;
  }) {
    const site = await siteRepo.findById(input.tenantId, input.siteId);
    if (!site) throw Errors.notFound('site');
    if (!(await siteRepo.userHasAccess(input.tenantId, input.createdById, input.siteId, input.actorRole))) {
      throw Errors.forbidden('not assigned to site');
    }
    if (!input.machine.trim()) throw Errors.validation('machine name required');
    if (!['own', 'hired'].includes(input.ownership)) {
      throw Errors.validation('ownership must be own or hired');
    }
    const hoursWorked = new D(input.hoursWorked);
    const idleHours = new D(input.idleHours);
    const dieselLtr = new D(input.dieselLtr);
    if (hoursWorked.lt(0) || idleHours.lt(0) || dieselLtr.lt(0)) {
      throw Errors.validation('hours and diesel must be ≥ 0');
    }
    return machineryRepo.createEntry({
      tenantId: input.tenantId,
      siteId: input.siteId,
      date: parseISODate(input.date),
      machine: input.machine.trim(),
      ownership: input.ownership,
      hoursWorked,
      idleHours,
      dieselLtr,
      remark: input.remark ?? null,
      createdById: input.createdById,
    });
  },

  async listEntries(tenantId: string, filter: { siteId?: string; from?: string; to?: string }) {
    const entries = await machineryRepo.listEntries(tenantId, {
      siteId: filter.siteId,
      from: filter.from ? parseISODate(filter.from) : undefined,
      to: filter.to ? parseISODate(filter.to) : undefined,
    });
    const totalHours = entries.reduce((acc, e) => acc.add(e.hoursWorked as unknown as string), new D(0));
    const totalDieselLtr = entries.reduce((acc, e) => acc.add(e.dieselLtr as unknown as string), new D(0));
    return {
      entries,
      totalHours: totalHours.toString(),
      totalDieselLtr: totalDieselLtr.toString(),
    };
  },

  async updateEntry(input: {
    tenantId: string;
    id: string;
    actorId: string;
    actorRole: string;
    patch: {
      machine?: string;
      ownership?: string;
      hoursWorked?: string;
      idleHours?: string;
      dieselLtr?: string;
      remark?: string | null;
    };
  }) {
    const row = await machineryRepo.findEntry(input.tenantId, input.id);
    if (!row) throw Errors.notFound('machinery entry');
    assertCanMutate(input.actorRole, input.actorId, row.createdById);

    const patch: Parameters<typeof machineryRepo.updateEntry>[1] = {};
    if (input.patch.machine !== undefined) {
      if (!input.patch.machine.trim()) throw Errors.validation('machine name required');
      patch.machine = input.patch.machine.trim();
    }
    if (input.patch.ownership !== undefined) {
      if (!['own', 'hired'].includes(input.patch.ownership)) {
        throw Errors.validation('ownership must be own or hired');
      }
      patch.ownership = input.patch.ownership;
    }
    for (const [k, raw] of [
      ['hoursWorked', input.patch.hoursWorked],
      ['idleHours', input.patch.idleHours],
      ['dieselLtr', input.patch.dieselLtr],
    ] as const) {
      if (raw !== undefined) {
        const v = new D(raw);
        if (v.lt(0)) throw Errors.validation(`${k} must be ≥ 0`);
        (patch as Record<string, unknown>)[k] = v;
      }
    }
    if (input.patch.remark !== undefined) patch.remark = input.patch.remark;
    return machineryRepo.updateEntry(input.id, patch);
  },

  async deleteEntry(input: { tenantId: string; id: string; actorId: string; actorRole: string }) {
    const row = await machineryRepo.findEntry(input.tenantId, input.id);
    if (!row) throw Errors.notFound('machinery entry');
    assertCanMutate(input.actorRole, input.actorId, row.createdById);
    await machineryRepo.deleteEntry(input.id);
    return row;
  },
};

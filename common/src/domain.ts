import type {
  Role,
  LabourCategory,
  LabourSource,
  MaterialUnit,
  MaterialTxnKind,
  MachineOwnership,
} from './enums.js';

export interface Tenant {
  id: string;
  name: string;
  createdAt: string;
}

export interface User {
  id: string;
  tenantId: string;
  phone: string;
  email: string | null;
  name: string;
  role: Role;
  createdAt: string;
}

export interface Site {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  address: string | null;
  budgetPaise: string | null;
  imprestLimitPaise: string | null;
  active: boolean;
  createdAt: string;
}

export interface MaterialItem {
  id: string;
  tenantId: string;
  name: string;
  unit: MaterialUnit;
  varianceNormBps: number;
  active: boolean;
}

export interface LabourEntry {
  id: string;
  tenantId: string;
  siteId: string;
  date: string;
  category: LabourCategory;
  source: LabourSource;
  count: number;
  ratePaise: string;
  amountPaise: string;
  contractorName: string | null;
  remark: string | null;
  createdBy: string;
  createdAt: string;
}

export interface LabourContractorBill {
  id: string;
  tenantId: string;
  siteId: string;
  billNo: string;
  weekStart: string;
  contractor: string;
  workItem: string;
  unit: string;
  qty: string;
  ratePaise: string;
  amountPaise: string;
  measuredBy: string | null;
  certifiedBy: string | null;
  createdAt: string;
}

export interface MaterialTransaction {
  id: string;
  tenantId: string;
  siteId: string;
  itemId: string;
  date: string;
  kind: MaterialTxnKind;
  qty: string;
  vendor: string | null;
  challanNo: string | null;
  activity: string | null;
  transferPeerSiteId: string | null;
  remark: string | null;
  enteredBy: string;
  createdAt: string;
}

export interface MaterialStockSnapshot {
  siteId: string;
  itemId: string;
  itemName: string;
  unit: MaterialUnit;
  openingQty: string;
  receivedQty: string;
  consumedQty: string;
  transferInQty: string;
  transferOutQty: string;
  adjustmentQty: string;
  closingQty: string;
}

export interface MachineryEntry {
  id: string;
  tenantId: string;
  siteId: string;
  date: string;
  machine: string;
  ownership: MachineOwnership;
  hoursWorked: string;
  idleHours: string;
  dieselLtr: string;
  remark: string | null;
  createdById: string;
  createdAt: string;
}

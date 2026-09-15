import type { Role } from './enums.js';
import type {
  User,
  Site,
  LabourEntry,
  LabourContractorBill,
  MachineryEntry,
  MaterialItem,
  MaterialTransaction,
  MaterialStockSnapshot,
} from './domain.js';

export interface ApiError {
  error: string;
  code: string;
  requestId?: string;
  details?: unknown;
}

export interface AuthLoginBody {
  /** Any format — bare 10 digits, +91 prefix, spaces are fine. Server normalizes. */
  phone: string;
  password: string;
}
export interface AuthLoginResponse {
  accessToken: string;
  user: User;
}
export interface AuthMeResponse {
  user: User;
}

export interface SiteCreateBody {
  code: string;
  name: string;
  address?: string | null;
  budgetPaise?: string | null;
  imprestLimitPaise?: string | null;
}
export interface SiteListResponse {
  sites: Site[];
}

export interface UserCreateBody {
  phone: string;
  email?: string | null;
  name: string;
  role: Role;
  password: string;
  siteIds?: string[];
}
export interface UserListResponse {
  users: User[];
}

export interface LabourEntryCreateBody {
  siteId: string;
  date: string;
  category: string;
  source: string;
  count: number;
  ratePaise: string;
  contractorName?: string | null;
  remark?: string | null;
}
export interface LabourListResponse {
  entries: LabourEntry[];
  totalAmountPaise: string;
}

export interface ContractorBillCreateBody {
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
}

export interface MaterialItemCreateBody {
  name: string;
  unit: string;
  varianceNormBps?: number;
}
export interface MaterialItemListResponse {
  items: MaterialItem[];
}

export interface MaterialTransferBody {
  fromSiteId: string;
  toSiteId: string;
  itemId: string;
  date: string;
  qty: string;
  transferChallanNo: string;
  remark?: string | null;
}

export interface MaterialTransferResponse {
  transferChallanNo: string;
  out: MaterialTransaction;
  in: MaterialTransaction;
}

export interface MaterialTxnCreateBody {
  siteId: string;
  itemId: string;
  date: string;
  kind: string;
  qty: string;
  vendor?: string | null;
  challanNo?: string | null;
  activity?: string | null;
  transferPeerSiteId?: string | null;
  remark?: string | null;
}
export interface MaterialTxnListResponse {
  transactions: MaterialTransaction[];
}

export interface MaterialStockResponse {
  siteId: string;
  asOf: string;
  snapshots: MaterialStockSnapshot[];
}

export interface MaterialVerificationCreateBody {
  siteId: string;
  itemId: string;
  date: string;
  bookQty: string;
  physicalQty: string;
  explanation?: string | null;
  countersigned?: boolean;
}

export interface ContractorBillListResponse {
  bills: LabourContractorBill[];
  totalAmountPaise: string;
}

export interface MachineryEntryCreateBody {
  siteId: string;
  date: string;
  machine: string;
  ownership: string;
  hoursWorked: string;
  idleHours: string;
  dieselLtr: string;
  remark?: string | null;
}
export interface MachineryListResponse {
  entries: MachineryEntry[];
  totalHours: string;
  totalDieselLtr: string;
}

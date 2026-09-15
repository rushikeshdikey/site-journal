export const Role = {
  Owner: 'owner',
  Supervisor: 'supervisor',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const LabourCategory = {
  Mason: 'mason',
  Helper: 'helper',
  Carpenter: 'carpenter',
  BarBender: 'bar_bender',
  MachineOperator: 'machine_operator',
  Other: 'other',
} as const;
export type LabourCategory = (typeof LabourCategory)[keyof typeof LabourCategory];

export const LabourSource = {
  Departmental: 'departmental',
  Contractor: 'contractor',
} as const;
export type LabourSource = (typeof LabourSource)[keyof typeof LabourSource];

export const MaterialUnit = {
  Bags: 'bags',
  MT: 'mt',
  Cum: 'cum',
  Sqm: 'sqm',
  Kg: 'kg',
  Nos: 'nos',
  Ltr: 'ltr',
  Rmt: 'rmt',
} as const;
export type MaterialUnit = (typeof MaterialUnit)[keyof typeof MaterialUnit];

export const MaterialTxnKind = {
  Opening: 'opening',
  Receipt: 'receipt',
  Consumption: 'consumption',
  TransferIn: 'transfer_in',
  TransferOut: 'transfer_out',
  Adjustment: 'adjustment',
} as const;
export type MaterialTxnKind = (typeof MaterialTxnKind)[keyof typeof MaterialTxnKind];

export const MachineOwnership = {
  Own: 'own',
  Hired: 'hired',
} as const;
export type MachineOwnership = (typeof MachineOwnership)[keyof typeof MachineOwnership];

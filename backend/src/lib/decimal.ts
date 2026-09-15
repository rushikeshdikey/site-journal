import { Prisma } from '@prisma/client';

export const D = Prisma.Decimal;
export type Decimal = Prisma.Decimal;

export function toDecimal(v: string | number | Decimal | null | undefined): Decimal {
  if (v === null || v === undefined) return new D(0);
  return new D(v);
}

export function decimalToString(v: Decimal | null | undefined): string {
  if (v === null || v === undefined) return '0';
  return v.toString();
}

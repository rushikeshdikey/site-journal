import { describe, expect, it } from 'vitest';
import { D } from '../src/lib/decimal.js';

/**
 * Mirror the closing-stock formula from materialRepo.stockSnapshot in a pure
 * function so we can test it independently: closing = opening + received +
 * transferIn + adjustment − consumed − transferOut.
 */
function closing(input: {
  opening?: string;
  received?: string;
  consumed?: string;
  transferIn?: string;
  transferOut?: string;
  adjustment?: string;
}): string {
  const o = new D(input.opening ?? '0');
  const r = new D(input.received ?? '0');
  const c = new D(input.consumed ?? '0');
  const ti = new D(input.transferIn ?? '0');
  const to = new D(input.transferOut ?? '0');
  const adj = new D(input.adjustment ?? '0');
  return o.add(r).add(ti).add(adj).sub(c).sub(to).toString();
}

function varianceBps(book: string, physical: string): number {
  const b = new D(book);
  const p = new D(physical);
  const variance = p.sub(b);
  if (variance.eq(0)) return 0;
  return Math.round(variance.abs().div(b.eq(0) ? new D(1) : b).mul(10000).toNumber());
}

describe('material closing-stock math', () => {
  it('basic opening + receipt − consumption', () => {
    expect(closing({ opening: '50', received: '100', consumed: '60' })).toBe('90');
  });

  it('inter-site transfers net out', () => {
    expect(
      closing({ opening: '30', transferIn: '10', transferOut: '5', consumed: '2' }),
    ).toBe('33');
  });

  it('adjustment can be positive or negative (positive here)', () => {
    expect(closing({ opening: '10', adjustment: '2' })).toBe('12');
  });

  it('handles fractional (RMC in cum)', () => {
    expect(closing({ opening: '0', received: '4.5', consumed: '3.75' })).toBe('0.75');
  });
});

describe('material variance bps', () => {
  it('zero variance', () => {
    expect(varianceBps('100', '100')).toBe(0);
  });

  it('2% shortage → 200 bps (cement within norm)', () => {
    expect(varianceBps('100', '98')).toBe(200);
  });

  it('takes absolute value (surplus counts too)', () => {
    expect(varianceBps('100', '103')).toBe(300);
  });

  it('handles book=0 without dividing by zero', () => {
    // Any physical count when book is zero is treated as raw variance.
    expect(varianceBps('0', '5')).toBe(50000);
  });
});

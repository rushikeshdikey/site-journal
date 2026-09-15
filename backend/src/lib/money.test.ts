import { describe, expect, it } from 'vitest';
import { paiseToRupeesString, rupeesToPaise } from './money.js';

describe('money helpers', () => {
  it('converts whole rupees to paise', () => {
    expect(rupeesToPaise('100')).toBe(10000n);
    expect(rupeesToPaise(100)).toBe(10000n);
  });

  it('handles paise fractions and rounding of two digits', () => {
    expect(rupeesToPaise('123.45')).toBe(12345n);
    expect(rupeesToPaise('0.5')).toBe(50n);
    expect(rupeesToPaise('0.05')).toBe(5n);
  });

  it('strips commas (Indian formatting input)', () => {
    expect(rupeesToPaise('1,00,000')).toBe(10_000_000n);
  });

  it('round-trips through paiseToRupeesString', () => {
    expect(paiseToRupeesString(10000n)).toBe('100.00');
    expect(paiseToRupeesString(12345n)).toBe('123.45');
    expect(paiseToRupeesString(0n)).toBe('0.00');
    expect(paiseToRupeesString(5n)).toBe('0.05');
  });

  it('handles negative amounts', () => {
    expect(rupeesToPaise('-45.10')).toBe(-4510n);
    expect(paiseToRupeesString(-4510n)).toBe('-45.10');
  });
});

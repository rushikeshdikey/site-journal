import { describe, expect, it } from 'vitest';
import { formatIndianPhone, normalizeIndianPhone, normalizeIndianPhoneLoose } from './phone.js';

describe('normalizeIndianPhone', () => {
  it('accepts a bare 10-digit number starting with 6-9', () => {
    expect(normalizeIndianPhone('9422100002')).toBe('+919422100002');
    expect(normalizeIndianPhone('7000012345')).toBe('+917000012345');
    expect(normalizeIndianPhone('6100012345')).toBe('+916100012345');
  });

  it('accepts a +91-prefixed number', () => {
    expect(normalizeIndianPhone('+919422100002')).toBe('+919422100002');
  });

  it('accepts spaces and dashes and normalizes', () => {
    expect(normalizeIndianPhone('+91 94221 00002')).toBe('+919422100002');
    expect(normalizeIndianPhone('94221-00002')).toBe('+919422100002');
    expect(normalizeIndianPhone(' 91 9422 100 002 ')).toBe('+919422100002');
  });

  it('rejects numbers that start with 0–5 (not Indian mobile prefixes)', () => {
    expect(() => normalizeIndianPhone('5422100002')).toThrow();
    expect(() => normalizeIndianPhone('0422100002')).toThrow();
  });

  it('rejects wrong length', () => {
    expect(() => normalizeIndianPhone('942210000')).toThrow(); // 9 digits
    expect(() => normalizeIndianPhone('94221000023')).toThrow(); // 11 digits
    expect(() => normalizeIndianPhone('')).toThrow();
  });

  it('rejects clearly non-Indian E.164 numbers', () => {
    expect(() => normalizeIndianPhone('+1415555010')).toThrow();
  });
});

describe('normalizeIndianPhoneLoose', () => {
  it('returns null on invalid input instead of throwing', () => {
    expect(normalizeIndianPhoneLoose('bogus')).toBeNull();
    expect(normalizeIndianPhoneLoose('5422100002')).toBeNull();
  });

  it('normalizes valid input the same way', () => {
    expect(normalizeIndianPhoneLoose('+91 94221 00002')).toBe('+919422100002');
  });
});

describe('formatIndianPhone', () => {
  it('formats E.164 into readable groups', () => {
    expect(formatIndianPhone('+919422100002')).toBe('+91 94221 00002');
  });

  it('returns the input unchanged when it does not match', () => {
    expect(formatIndianPhone('+15551234567')).toBe('+15551234567');
  });
});

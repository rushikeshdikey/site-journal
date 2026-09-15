/**
 * Indian mobile normalization. Ported from fuelsync's pattern.
 *
 *  - `normalizeIndianPhone` (strict): throws on invalid input. Use at creation
 *    paths where we want to reject garbage.
 *  - `normalizeIndianPhoneLoose`: returns null on invalid input. Use at login
 *    where we want a uniform "invalid credentials" response instead of leaking
 *    format hints.
 *
 * Accepts: bare 10 digits, +91 prefix, 91 prefix, spaces, dashes.
 * Always returns E.164: +91XXXXXXXXXX.
 */

const INDIAN_MOBILE_START = /^[6-9]/;

export function normalizeIndianPhone(input: string): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D+/g, '');
  if (digits.length === 10 && INDIAN_MOBILE_START.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && INDIAN_MOBILE_START.test(digits.slice(2))) {
    return `+${digits}`;
  }
  throw new Error('invalid Indian mobile number');
}

export function normalizeIndianPhoneLoose(input: string): string | null {
  try {
    return normalizeIndianPhone(input);
  } catch {
    return null;
  }
}

/** For display — `+91XXXXXXXXXX` → `+91 XXXXX XXXXX`. */
export function formatIndianPhone(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  if (!m) return e164;
  return `+91 ${m[1]} ${m[2]}`;
}

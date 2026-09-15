/**
 * INR money helpers. All money in the DB is BigInt paise.
 * These helpers are for computing/formatting only — the wire format is a string
 * (BigInt cannot go through JSON without a serializer).
 */

export function rupeesToPaise(rupees: string | number): bigint {
  const s = typeof rupees === 'number' ? rupees.toString() : rupees;
  const [whole, frac = ''] = s.trim().replace(/,/g, '').split('.');
  const paddedFrac = (frac + '00').slice(0, 2);
  const sign = whole?.startsWith('-') ? -1n : 1n;
  const wholeAbs = (whole ?? '0').replace('-', '');
  return sign * (BigInt(wholeAbs) * 100n + BigInt(paddedFrac || '0'));
}

export function paiseToRupeesString(paise: bigint): string {
  const neg = paise < 0n;
  const abs = neg ? -paise : paise;
  const whole = abs / 100n;
  const frac = abs % 100n;
  const fracStr = frac.toString().padStart(2, '0');
  return `${neg ? '-' : ''}${whole.toString()}.${fracStr}`;
}

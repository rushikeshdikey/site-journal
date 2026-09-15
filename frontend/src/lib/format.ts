export function formatIndianINR(paise: string | bigint | number): string {
  const p = typeof paise === 'bigint' ? paise : BigInt(paise);
  const neg = p < 0n;
  const abs = neg ? -p : p;
  const whole = (abs / 100n).toString();
  const frac = (abs % 100n).toString().padStart(2, '0');

  // Indian numbering: last 3 digits, then groups of 2.
  const rev = whole.split('').reverse().join('');
  const chunks: string[] = [];
  chunks.push(rev.slice(0, 3));
  for (let i = 3; i < rev.length; i += 2) chunks.push(rev.slice(i, i + 2));
  const grouped = chunks.filter(Boolean).join(',').split('').reverse().join('');

  return `${neg ? '-' : ''}₹${grouped}.${frac}`;
}

export function formatISTDate(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: '2-digit' });
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

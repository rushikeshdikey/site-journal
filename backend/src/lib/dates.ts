/** Parse `YYYY-MM-DD` as a UTC midnight Date (Postgres `date` column). */
export function parseISODate(input: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!m) throw new Error(`invalid date: ${input}`);
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`invalid date: ${input}`);
  return d;
}

export function formatISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Monday of the ISO week containing `d`, UTC. */
export function startOfISOWeek(d: Date): Date {
  const day = d.getUTCDay(); // 0 = Sun
  const diff = day === 0 ? -6 : 1 - day;
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff));
  return r;
}

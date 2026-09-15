/**
 * Recursively convert BigInt, Prisma.Decimal, and Date to JSON-safe primitives.
 * Called at the boundary of route handlers before returning a payload.
 *
 * The recursion is careful: some objects (Prisma.Decimal, custom wrappers) have
 * a `toJSON` method that produces a primitive. We prefer that over iterating
 * their internal properties, otherwise we leak internals like `{s, e, d}`.
 */
export function safeJson<T>(v: T): T {
  if (v === null || v === undefined) return v;
  if (typeof v === 'bigint') return v.toString() as unknown as T;
  if (typeof v !== 'object') return v;

  if (v instanceof Date) return v.toISOString() as unknown as T;
  if (Array.isArray(v)) return v.map((x) => safeJson(x)) as unknown as T;

  const maybeToJSON = (v as { toJSON?: () => unknown }).toJSON;
  if (typeof maybeToJSON === 'function') {
    const j = maybeToJSON.call(v);
    if (j === null || j === undefined) return j as unknown as T;
    if (typeof j !== 'object') return j as unknown as T;
    // toJSON returned another object — recurse (dates already caught above).
    return safeJson(j) as T;
  }

  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    out[k] = safeJson(val);
  }
  return out as T;
}

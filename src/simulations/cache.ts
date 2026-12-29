export const REDIS_MS = 1, DB_MS = 48;
export type WriteMode = "invalidate" | "through" | "none";
export type Read = { ms: number; from: "Redis" | "PostgreSQL"; value: number; stale: boolean };
export type Cache = { now: number; ttl: number; db: number; entry: { value: number; expires: number } | null; hits: number; misses: number; dbReads: number; last: Read | null; history: Read[]; note: string };
export const create = (ttl = 10): Cache => ({ now: 0, ttl, db: 100, entry: null, hits: 0, misses: 0, dbReads: 0, last: null, history: [], note: "The cache is empty. Run the query." });
export const live = (c: Cache) => (c.entry && c.entry.expires > c.now ? c.entry : null);
export const remaining = (c: Cache) => (live(c) ? c.entry!.expires - c.now : 0);
export const advance = (c: Cache, seconds: number): Cache => {
  const next = { ...c, now: c.now + seconds };
  return live(c) && !live(next) ? { ...next, entry: null, note: "The TTL ran out and Redis dropped the key. The next read goes to PostgreSQL." } : next;
};
export function read(c: Cache): Cache {
  const e = live(c);
  const last: Read = e ? { ms: REDIS_MS, from: "Redis", value: e.value, stale: e.value !== c.db } : { ms: REDIS_MS + DB_MS + REDIS_MS, from: "PostgreSQL", value: c.db, stale: false };
  return {
    ...c, last, history: [...c.history, last].slice(-12), hits: c.hits + (e ? 1 : 0), misses: c.misses + (e ? 0 : 1), dbReads: c.dbReads + (e ? 0 : 1),
    entry: e ?? { value: c.db, expires: c.now + c.ttl },
    note: e ? (last.stale ? `Cache hit, but the value is stale: Redis says ₹${e.value} and PostgreSQL says ₹${c.db}.` : "Cache hit. PostgreSQL was never asked.") : "Cache miss. The value came from PostgreSQL and is now stored in Redis.",
  };
}
export function write(c: Cache, mode: WriteMode): Cache {
  const db = c.db + 5, cached = live(c);
  if (mode === "through") return { ...c, db, entry: { value: db, expires: c.now + c.ttl }, note: "Write-through: PostgreSQL and Redis were updated together." };
  if (mode === "invalidate") return { ...c, db, entry: null, note: "PostgreSQL was updated and the cached key deleted. The next read reloads it." };
  return { ...c, db, note: cached ? "PostgreSQL was updated but Redis wasn't. Reads are stale until the TTL runs out." : "PostgreSQL was updated. Nothing was cached." };
}
/** n readers arrive in the same instant. Without single-flight, every one that misses hits the database. */
export function stampede(c: Cache, n: number, singleFlight: boolean): Cache {
  const e = live(c), queries = e ? 0 : singleFlight ? 1 : n;
  return { ...c, hits: c.hits + (e ? n : 0), misses: c.misses + (e ? 0 : n), dbReads: c.dbReads + queries, entry: e ?? { value: c.db, expires: c.now + c.ttl },
    note: e ? `${n} readers arrived and all were served by Redis.` : singleFlight ? `${n} readers missed together. One queried PostgreSQL and the rest waited for its answer.` : `${n} readers missed together and all ${n} queried PostgreSQL. That is a cache stampede.` };
}

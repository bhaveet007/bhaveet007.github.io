export type Entry = { value: string; prev: string; next: string };
export type Lru = { cap: number; map: Map<string, Entry>; hits: number; misses: number; writes: number; note: string };
/** Sentinels mean that no operation has a special case for an empty list or for either end. */
export const HEAD = "head", TAIL = "tail";
export const create = (cap: number): Lru => ({ cap, map: new Map([[HEAD, { value: "", prev: "", next: TAIL }], [TAIL, { value: "", prev: HEAD, next: "" }]]), hits: 0, misses: 0, writes: 0, note: "The cache is empty." });
// Entries are replaced rather than changed, so an earlier state held by React stays valid.
const link = (m: Lru["map"], a: string, b: string) => { m.set(a, { ...m.get(a)!, next: b }); m.set(b, { ...m.get(b)!, prev: a }); };
const unlink = (m: Lru["map"], k: string) => { const e = m.get(k)!; link(m, e.prev, e.next); };
const toFront = (m: Lru["map"], k: string) => { const first = m.get(HEAD)!.next; link(m, k, first); link(m, HEAD, k); };

export function read(c: Lru, key: string): Lru {
  if (!c.map.has(key)) return { ...c, misses: c.misses + 1, writes: 0, note: `${key} is not in the map. That is a miss, and the list was not searched.` };
  const map = new Map(c.map); unlink(map, key); toFront(map, key);
  return { ...c, map, hits: c.hits + 1, writes: 6, note: `The map led straight to ${key}. It was unlinked and placed at the front with 6 pointer writes.` };
}
export function write(c: Lru, key: string, value: string): Lru {
  const map = new Map(c.map), known = map.has(key);
  let note = `${key} was added at the front.`, writes = 4;
  if (known) { unlink(map, key); writes += 2; note = `${key} was updated and moved to the front.`; }
  else if (size(c) >= c.cap) { const old = map.get(TAIL)!.prev; unlink(map, old); map.delete(old); writes += 2; note = `The cache was full, so ${old}, the least recently used, was dropped. ${key} was added at the front.`; }
  map.set(key, { value, prev: "", next: "" }); toFront(map, key);
  return { ...c, map, writes, note };
}
export const size = (c: Lru) => c.map.size - 2;
export function order(c: Lru): string[] { const out: string[] = []; for (let k = c.map.get(HEAD)!.next; k !== TAIL; k = c.map.get(k)!.next) out.push(k); return out; }

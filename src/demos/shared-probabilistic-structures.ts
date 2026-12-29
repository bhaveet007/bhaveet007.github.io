import { hash } from "./shared-hashing.ts";
import { rng } from "./shared-problem-solving.ts";
/** Visits where a few pages are very popular and most are rare, which is what real traffic tends to look like. */
export function stream(n: number): string[] { const r = rng(42); return Array.from({ length: n }, () => { const x = r(); return `page-${Math.floor(3000 * x * x * x)}`; }); }
export function tally(items: string[]) { const m = new Map<string, number>(); for (const x of items) m.set(x, (m.get(x) ?? 0) + 1); return m; }

export function bloom(items: Iterable<string>, size: number, hashes: number) {
  const cells = new Uint8Array(size), at = (x: string, i: number) => hash(x, i * 7919 + 1) % size;
  for (const x of items) for (let i = 0; i < hashes; i++) cells[at(x, i)] = 1;
  return { cells, has: (x: string) => { for (let i = 0; i < hashes; i++) if (!cells[at(x, i)]) return false; return true; } };
}
export const bloomTheory = (items: number, size: number, hashes: number) => (1 - Math.exp((-hashes * items) / size)) ** hashes;

export function countMin(items: string[], width: number, depth: number) {
  const rows = Array.from({ length: depth }, () => new Uint32Array(width)), at = (x: string, d: number) => hash(x, d * 104729 + 3) % width;
  for (const x of items) rows.forEach((r, d) => r[at(x, d)]++);
  return { estimate: (x: string) => Math.min(...rows.map((r, d) => r[at(x, d)])) };
}
/** The top p bits pick a register, which remembers the longest run of leading zeros seen in the other bits. */
export function hyperLogLog(items: Iterable<string>, p: number) {
  const m = 2 ** p, reg = new Uint8Array(m);
  for (const x of items) { const h = hash(x, 77), slot = h >>> (32 - p), rest = (h << p) >>> 0; reg[slot] = Math.max(reg[slot], Math.min(Math.clz32(rest), 32 - p) + 1); }
  const alpha = m === 16 ? 0.673 : m === 32 ? 0.697 : m === 64 ? 0.709 : 0.7213 / (1 + 1.079 / m);
  const raw = (alpha * m * m) / reg.reduce((s, r) => s + 2 ** -r, 0), empty = reg.filter((r) => r === 0).length;
  // Small counts leave registers empty, and the number of empty ones is then the better clue.
  return { reg, estimate: raw <= 2.5 * m && empty ? m * Math.log(m / empty) : raw };
}

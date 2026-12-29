/** 32-bit FNV-1a followed by a mixing step, because plain FNV spreads short similar strings poorly. */
export function hash(text: string, seed = 0): number {
  let h = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
export type Spot = { at: number; node: string };
export const KEYS = Array.from({ length: 2000 }, (_, i) => hash(`order-${i}`));
export const ring = (nodes: string[], copies: number): Spot[] => nodes.flatMap((node) => Array.from({ length: copies }, (_, i) => ({ at: hash(`${node}#${i}`), node }))).sort((a, b) => a.at - b.at);
/** The first spot at or after the key, wrapping round to the start. */
export function ownerOnRing(spots: Spot[], key: number): string {
  let lo = 0, hi = spots.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (spots[mid].at < key) lo = mid + 1; else hi = mid; }
  return spots[lo % spots.length].node;
}
export const byModulo = (nodes: string[], key: number) => nodes[key % nodes.length];
export function compare(before: string[], after: string[], copies: number) {
  const a = ring(before, copies), b = ring(after, copies), load = Object.fromEntries(after.map((n) => [n, 0]));
  let ringMoved = 0, moduloMoved = 0;
  for (const k of KEYS) { const now = ownerOnRing(b, k); load[now]++; if (ownerOnRing(a, k) !== now) ringMoved++; if (byModulo(before, k) !== byModulo(after, k)) moduloMoved++; }
  return { load, ringMoved, moduloMoved };
}

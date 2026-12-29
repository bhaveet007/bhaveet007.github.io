import { rng, shuffle } from "./shared-problem-solving.ts";
export type Shape = "random" | "nearly" | "reversed" | "repeats";
export type Count = { compares: number; writes: number };
export function makeInput(shape: Shape, n: number): number[] {
  const up = Array.from({ length: n }, (_, i) => i + 1), r = rng(n);
  if (shape === "random") return shuffle(up, 5);
  if (shape === "reversed") return up.reverse();
  if (shape === "repeats") return up.map(() => 1 + Math.floor(r() * 4) * Math.floor(n / 4));
  for (let i = 0; i < n / 20; i++) { const at = Math.floor(r() * (n - 1)); [up[at], up[at + 1]] = [up[at + 1], up[at]]; }
  return up;
}
type Sort = (a: number[], c: Count) => void;
const less = (c: Count, x: number, y: number) => { c.compares++; return x < y; };
const swap = (a: number[], c: Count, i: number, j: number) => { if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; c.writes += 2; } };
const insertion: Sort = (a, c) => { for (let i = 1; i < a.length; i++) { const x = a[i]; let j = i; while (j > 0 && less(c, x, a[j - 1])) { a[j] = a[j - 1]; c.writes++; j--; } if (j !== i) { a[j] = x; c.writes++; } } };
const merge: Sort = (a, c) => {
  const go = (lo: number, hi: number) => {
    if (hi - lo < 2) return;
    const mid = (lo + hi) >> 1; go(lo, mid); go(mid, hi);
    const l = a.slice(lo, mid), r = a.slice(mid, hi); let i = 0, j = 0;
    for (let k = lo; k < hi; k++) { a[k] = j >= r.length || (i < l.length && !less(c, r[j], l[i])) ? l[i++] : r[j++]; c.writes++; }
  };
  go(0, a.length);
};
const heap: Sort = (a, c) => {
  const sink = (i: number, n: number) => { for (;;) { let k = 2 * i + 1; if (k >= n) return; if (k + 1 < n && less(c, a[k], a[k + 1])) k++; if (!less(c, a[i], a[k])) return; swap(a, c, i, k); i = k; } };
  for (let i = (a.length >> 1) - 1; i >= 0; i--) sink(i, a.length);
  for (let n = a.length - 1; n > 0; n--) { swap(a, c, 0, n); sink(0, n); }
};
/** Lomuto partition with the first item as pivot: the textbook version, and the one that suffers on ordered data. */
const quickFirst: Sort = (a, c) => { const go = (lo: number, hi: number) => { if (lo >= hi) return; let m = lo; for (let i = lo + 1; i <= hi; i++) if (less(c, a[i], a[lo])) swap(a, c, ++m, i); swap(a, c, lo, m); go(lo, m - 1); go(m + 1, hi); }; go(0, a.length - 1); };
/** Random pivot, split three ways, so equal values are finished in one pass. */
const quickThree: Sort = (a, c) => {
  const r = rng(11);
  const go = (lo: number, hi: number) => {
    if (lo >= hi) return;
    const p = a[lo + Math.floor(r() * (hi - lo + 1))]; let lt = lo, i = lo, gt = hi;
    while (i <= gt) { if (less(c, a[i], p)) swap(a, c, lt++, i++); else if (less(c, p, a[i])) swap(a, c, i, gt--); else i++; }
    go(lo, lt - 1); go(gt + 1, hi);
  };
  go(0, a.length - 1);
};
export const SORTS: { name: string; run: Sort }[] = [{ name: "Insertion sort", run: insertion }, { name: "Merge sort", run: merge }, { name: "Heap sort", run: heap }, { name: "Quick sort, first item as pivot", run: quickFirst }, { name: "Quick sort, random pivot, three-way", run: quickThree }];
export const race = (input: number[]) => SORTS.map(({ name, run }) => { const a = [...input], c = { compares: 0, writes: 0 }; run(a, c); return { name, ...c, output: a }; });

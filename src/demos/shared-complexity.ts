import { shuffle } from "./shared-problem-solving.ts";
export const SUBSET_LIMIT = 18, MAX_N = 64;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Each function does the real work on n items and returns how many basic steps it took. */
export const WORK = {
  binary(n: number) { const a = range(n); let lo = 0, hi = n, steps = 0; while (lo < hi) { steps++; const mid = (lo + hi) >> 1; if (a[mid] < n) lo = mid + 1; else hi = mid; } return steps; },
  scan(n: number) { let steps = 0; for (const x of range(n)) { steps++; if (x === n) break; } return steps; },
  merge(n: number) {
    let steps = 0;
    const sort = (a: number[]): number[] => {
      if (a.length < 2) return a;
      const mid = a.length >> 1, l = sort(a.slice(0, mid)), r = sort(a.slice(mid)), out: number[] = [];
      let i = 0, j = 0;
      while (i < l.length && j < r.length) { steps++; out.push(l[i] <= r[j] ? l[i++] : r[j++]); }
      return out.concat(l.slice(i), r.slice(j));
    };
    sort(shuffle(range(n), 7)); return steps;
  },
  pairs(n: number) { const a = range(n); let steps = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { steps++; if (a[i] === a[j]) return steps; } return steps; },
  subsets(n: number) { let steps = 0; const walk = (i: number) => { if (i === n) { steps++; return; } walk(i + 1); walk(i + 1); }; walk(0); return steps; },
};
export type Job = keyof typeof WORK;
export type Point = { n: number; steps: number };
export const measure = (job: Job): Point[] => range((job === "subsets" ? SUBSET_LIMIT : MAX_N) - 1).map((i) => ({ n: i + 2, steps: WORK[job](i + 2) }));

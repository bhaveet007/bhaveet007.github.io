/** Small seeded generator (mulberry32), so the server and the browser draw the same numbers. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
export function shuffle<T>(list: readonly T[], seed: number): T[] {
  const a = [...list], r = rng(seed);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function sortedNumbers(n: number, seed: number): number[] {
  const r = rng(seed); let at = 0;
  return Array.from({ length: n }, () => (at += 1 + Math.floor(r() * 9)));
}
export type Pair = { l: number; r: number; sum: number };
export type Step = Pair & { best: Pair; drops: "row" | "column" };
const closer = (a: Pair, b: Pair | undefined, target: number) => !b || Math.abs(a.sum - target) < Math.abs(b.sum - target);

/** Looks at every pair. Slow, and right whatever order the numbers are in. */
export function everyPair(nums: number[], target: number) {
  let best: Pair | undefined, checks = 0;
  for (let l = 0; l < nums.length; l++) for (let r = l + 1; r < nums.length; r++) { checks++; const p = { l, r, sum: nums[l] + nums[r] }; if (closer(p, best, target)) best = p; }
  return { best: best!, checks };
}
/** Keeps one promise: every pair outside l..r has been ruled out. That only holds when the input is sorted. */
export function twoEnds(nums: number[], target: number): Step[] {
  const steps: Step[] = [];
  let l = 0, r = nums.length - 1, best: Pair | undefined;
  while (l < r) {
    const p = { l, r, sum: nums[l] + nums[r] };
    if (closer(p, best, target)) best = p;
    const drops = p.sum < target ? "row" : "column";
    steps.push({ ...p, best: best!, drops });
    if (drops === "row") l++; else r--;
  }
  return steps;
}

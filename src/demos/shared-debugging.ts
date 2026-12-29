export const RELEASES = 64;
export function random(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export type Step = { release: number; runs: number; failed: boolean; low: number; high: number };
/** Binary search between a known good release 0 and a known bad last release. A bad release fails a test run only `rate` per cent of the time, so a pass can mislead. */
export function bisect(bad: number, rate: number, runs: number, r: () => number) {
  const steps: Step[] = []; let low = 0, high = RELEASES;
  while (high - low > 1) {
    const release = (low + high) >> 1; let used = 0, failed = false;
    while (used < runs && !failed) { used++; failed = release >= bad && r() * 100 < rate; }
    if (failed) high = release; else low = release;
    steps.push({ release, runs: used, failed, low, high });
  }
  return { found: high, steps, runs: steps.reduce((a, s) => a + s.runs, 0) };
}
/** How often the whole search names the right release, measured over many seeded searches. */
export function accuracy(rate: number, runs: number, trials = 1000) {
  const r = random(7); let right = 0;
  for (let i = 0; i < trials; i++) { const bad = 1 + Math.floor(r() * RELEASES); if (bisect(bad, rate, runs, r).found === bad) right++; }
  return Math.round((right / trials) * 100);
}

/** Small seeded generator, so the same settings always give the same assignment. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plain sharding: workers are cut into fixed groups and customers dealt out evenly. */
export function plain(customers: number, workers: number, size: number): number[][] {
  const groups = Math.floor(workers / size);
  return Array.from({ length: customers }, (_, c) => Array.from({ length: size }, (_, i) => (c % groups) * size + i));
}

/** Shuffle sharding: every customer draws its own random set of distinct workers. */
export function shuffle(customers: number, workers: number, size: number, seed: number): number[][] {
  const next = rng(seed);
  return Array.from({ length: customers }, () => {
    const pool = Array.from({ length: workers }, (_, i) => i);
    for (let i = 0; i < size; i++) {
      const j = i + Math.floor(next() * (workers - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, size).sort((a, b) => a - b);
  });
}

/** How many of each customer's workers survive once the bad customer has taken down all of its own. */
export function survivors(shards: number[][], bad: number): number[] {
  const dead = new Set(shards[bad]);
  return shards.map((s) => s.filter((w) => !dead.has(w)).length);
}

export function combinations(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

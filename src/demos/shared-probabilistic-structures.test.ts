import assert from "node:assert/strict";
import test from "node:test";
import { bloom, bloomTheory, countMin, hyperLogLog, stream, tally } from "./shared-probabilistic-structures.ts";
const items = stream(20000), truth = tally(items);
test("Bloom never misses and is close to the formula", () => {
  const f = bloom(truth.keys(), 16384, 4); for (const k of truth.keys()) assert.ok(f.has(k));
  let wrong = 0; for (let i = 0; i < 20000; i++) if (f.has(`new-${i}`)) wrong++;
  assert.ok(Math.abs(wrong / 20000 - bloomTheory(truth.size, 16384, 4)) < 0.02);
});
test("Count-Min never undercounts", () => { const c = countMin(items, 256, 4); for (const [k, n] of truth) assert.ok(c.estimate(k) >= n); });
test("HyperLogLog lands within four standard errors", () => { for (const p of [6, 8, 10, 12]) for (const n of [500, 20000, 100000]) { const e = hyperLogLog(Array.from({ length: n }, (_, i) => `u${i}`), p).estimate; assert.ok(Math.abs(e / n - 1) < (4 * 1.04) / 2 ** (p / 2), `${p} ${n} ${e}`); } });

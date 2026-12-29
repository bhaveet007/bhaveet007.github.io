import assert from "node:assert/strict";
import test from "node:test";
import { slidingMax } from "./shared-stacks-and-queues.ts";
import { rng } from "./shared-problem-solving.ts";
test("matches a rescan of every window within 2n operations", () => {
  const r = rng(9);
  for (let t = 0; t < 200; t++) { const n = 1 + (t % 20), k = 1 + (t % 6), a = Array.from({ length: n }, () => Math.floor(r() * 20)), s = slidingMax(a, k); assert.ok(s.ops <= 2 * n); s.steps.forEach((x, i) => assert.equal(x.max, i < k - 1 ? null : Math.max(...a.slice(i - k + 1, i + 1)))); }
});

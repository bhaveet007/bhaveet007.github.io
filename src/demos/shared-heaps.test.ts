import assert from "node:assert/strict";
import test from "node:test";
import { add, bigger, median, smaller, type Before, type Halves } from "./shared-heaps.ts";
import { rng } from "./shared-problem-solving.ts";
const ok = (h: number[], b: Before<number>) => h.every((x, i) => i === 0 || !b(x, h[(i - 1) >> 1]));
test("median matches sorting after every number", () => {
  const r = rng(4); let s: Halves = { low: [], high: [], note: "" }; const seen: number[] = [];
  for (let i = 0; i < 400; i++) { const x = Math.floor(r() * 100); s = add(s, x); seen.push(x); seen.sort((a, b) => a - b); const m = seen.length >> 1; assert.equal(median(s), seen.length % 2 ? seen[m] : (seen[m - 1] + seen[m]) / 2); assert.ok(ok(s.low, bigger) && ok(s.high, smaller)); }
});

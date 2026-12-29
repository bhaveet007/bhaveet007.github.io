import assert from "node:assert/strict";
import test from "node:test";
import { everyPair, shuffle, sortedNumbers, twoEnds } from "./shared-problem-solving.ts";
const gap = (sum: number, t: number) => Math.abs(sum - t);
test("two ends agrees with every pair on sorted input, in n - 1 checks", () => {
  for (let seed = 1; seed < 200; seed++) { const n = 2 + (seed % 14), nums = sortedNumbers(n, seed), t = (seed * 7) % 160, s = twoEnds(nums, t); assert.equal(s.length, n - 1); assert.equal(gap(s.at(-1)!.best.sum, t), gap(everyPair(nums, t).best.sum, t)); }
});
test("unsorted input can break it", () => {
  let wrong = 0;
  for (let seed = 1; seed < 100; seed++) { const nums = shuffle(sortedNumbers(10, seed), seed), t = 50; if (gap(twoEnds(nums, t).at(-1)!.best.sum, t) !== gap(everyPair(nums, t).best.sum, t)) wrong++; }
  assert.ok(wrong > 0);
});

import assert from "node:assert/strict";
import test from "node:test";
import { measure, WORK } from "./shared-complexity.ts";
test("counts match the theory", () => {
  assert.equal(WORK.scan(64), 64); assert.equal(WORK.pairs(64), 2016); assert.equal(WORK.subsets(10), 1024); assert.ok(WORK.binary(64) <= 7);
  const m = WORK.merge(64); assert.ok(m > 192 && m <= 321);
  assert.equal(measure("scan").at(-1)!.n, 64); assert.equal(measure("subsets").at(-1)!.n, 18);
});

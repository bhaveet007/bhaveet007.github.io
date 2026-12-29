import assert from "node:assert/strict";
import { test } from "node:test";
import { CASES, check, simpler } from "./shared-testing.ts";
test("fixed versions pass for many seeds", () => { for (const c of Object.values(CASES)) for (let s = 1; s <= 30; s++) assert.ok(check(c, s, true).passed); });
test("each bug is found, and no simpler input still fails", () => {
  for (const c of Object.values(CASES)) for (let s = 1; s <= 30; s++) {
    const r = check(c, s, false); assert.equal(r.passed, false);
    const last = r.trail.at(-1)!; assert.ok(!c.holds(last, false));
    for (const x of simpler(last)) assert.ok(!c.valid(x) || c.holds(x, false));
  }
});
test("shrinking reaches the known smallest cases", () => { assert.equal(check(CASES.runs, 1, false).trail.at(-1)!.length, 10); assert.equal(check(CASES.sort, 1, false).trail.at(-1)!.length, 2); });

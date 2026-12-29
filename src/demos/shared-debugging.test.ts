import assert from "node:assert/strict";
import { test } from "node:test";
import { accuracy, bisect, random, RELEASES } from "./shared-debugging.ts";
test("a reliable failure is always found in six steps", () => { for (let bad = 1; bad <= RELEASES; bad++) { const b = bisect(bad, 100, 1, random(bad)); assert.equal(b.found, bad); assert.equal(b.steps.length, 6); } });
test("a flaky failure can only mislead towards later releases", () => { for (let s = 0; s < 500; s++) assert.ok(bisect(20, 40, 1, random(s)).found >= 20); });
test("more runs per release make the answer more reliable", () => { assert.equal(accuracy(100, 1), 100); assert.ok(accuracy(40, 1) < accuracy(40, 4)); assert.ok(accuracy(40, 10) > 95); });

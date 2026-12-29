import assert from "node:assert/strict";
import { test } from "node:test";
import { isOn, rollout } from "./shared-software-construction.ts";
test("raising the percentage never removes a user", () => {
  for (let u = 0; u < 2000; u++) for (let p = 5; p < 100; p += 5) if (isOn("flag", "checkout", u, 0, p)) assert.ok(isOn("flag", "checkout", u, 0, p + 5));
});
test("buckets are spread evenly", () => { const r = rollout("flag", 20, 20, 0, 20000); assert.ok(Math.abs(r.a - 4000) < 250); assert.ok(Math.abs(r.both - 800) < 150); });
test("hashing only the user picks the same people for both flags", () => { const r = rollout("user", 20, 20, 0); assert.equal(r.both, r.a); });
test("only random assignment flips between visits", () => { assert.equal(rollout("flag", 30, 30, 1).flipped, 0); assert.ok(rollout("random", 30, 30, 1).flipped > 0); });

import assert from "node:assert/strict";
import test from "node:test";
import { table, walkBack } from "./shared-dynamic-programming.ts";
import { rng } from "./shared-problem-solving.ts";
test("known distances", () => { for (const [a, b, d] of [["kitten", "sitting", 3], ["", "abc", 3], ["abc", "", 3], ["same", "same", 0], ["flaw", "lawn", 2]] as const) assert.equal(table([...a], [...b])[a.length][b.length], d); });
test("replaying the path produces the target at the stated cost", () => {
  const r = rng(6), word = () => Array.from({ length: Math.floor(r() * 9) }, () => "abc"[Math.floor(r() * 3)]);
  for (let k = 0; k < 200; k++) { const a = word(), b = word(), t = table(a, b), p = walkBack(t, a, b); const out = p.flatMap((m) => (m.op === "delete" ? [] : m.op === "keep" ? [a[m.i - 1]] : [b[m.j - 1]])); assert.deepEqual(out, b); assert.equal(p.filter((m) => m.op !== "keep").length, t[a.length][b.length]); }
});

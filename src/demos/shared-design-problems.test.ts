import assert from "node:assert/strict";
import { test } from "node:test";
import { pack, replay, type Action } from "./shared-design-problems.ts";
const issue = (count: number): Action => ({ kind: "issue", count }), tick: Action = { kind: "tick" }, back: Action = { kind: "back" };
const script = [issue(3), tick, issue(3), tick, tick, issue(3), back, issue(3), tick, issue(3), tick, tick, issue(3)];

test("bits land where they should", () => {
  const v = BigInt(pack(5, 7, 9));
  assert.deepEqual([v >> BigInt(22), (v >> BigInt(12)) & BigInt(1023), v & BigInt(4095)].map(Number), [5, 7, 9]);
});
test("only the naive policy repeats after the clock steps back", () => {
  assert.ok(replay(script, "naive", 1).repeats > 0);
  const wait = replay(script, "wait", 1), logical = replay(script, "logical", 1);
  assert.equal(wait.repeats, 0); assert.ok(wait.refused > 0);
  assert.equal(logical.repeats, 0); assert.equal(logical.issued, 18);
});
test("a burst past 4,096 rolls into the next millisecond", () => {
  for (const p of ["naive", "wait", "logical"] as const) { const r = replay([issue(5000), tick, issue(5000)], p, 1); assert.equal(r.repeats, 0); assert.equal(r.issued, 10000); }
});

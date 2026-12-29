import assert from "node:assert/strict";
import test from "node:test";
import { compare, KEYS, ownerOnRing, ring } from "./shared-hashing.ts";
test("adding a node only moves keys to that node", () => {
  const a = ring(["A", "B", "C"], 20), b = ring(["A", "B", "C", "D"], 20);
  for (const k of KEYS) { const now = ownerOnRing(b, k); assert.ok(now === "D" || now === ownerOnRing(a, k)); }
});
test("the ring moves far fewer keys than modulo", () => {
  const r = compare(["A", "B", "C", "D"], ["A", "B", "C", "D", "E"], 40);
  assert.ok(r.ringMoved < 700 && r.moduloMoved > 1400); assert.equal(Object.values(r.load).reduce((x, y) => x + y), KEYS.length);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { burn, evaluate, samples, spans, START } from "./shared-observability.ts";
const get = (e: number, m: number) => Object.fromEntries(evaluate(e, m).rules.map((r) => [r.id, r.on]));

test("burn is the window's error share over the budget", () => {
  const b = burn(samples(1, 600), 5);
  assert.ok(Math.abs(b[START + 4] - 10) < 1e-9);
});
test("a short blip trips only the short window", () => {
  const r = get(3, 3);
  assert.equal(r.short.length, 1); assert.equal(r.long.length + r.fast.length + r.slow.length, 0);
});
test("the pair stops soon after recovery while the long window lingers", () => {
  const r = get(5, 45), end = START + 45;
  assert.ok(r.fast[0].to - end <= 5); assert.ok(r.long[0].to - end > 30);
});
test("a slow burn is caught only by the slow pair", () => {
  const r = get(0.8, 330);
  assert.equal(r.fast.length, 0); assert.equal(r.slow.length, 1);
});
test("spans", () => assert.deepEqual(spans([true, true, false, true]), [{ from: 0, to: 2 }, { from: 3, to: 4 }]));

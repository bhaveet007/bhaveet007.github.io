import assert from "node:assert/strict";
import { test } from "node:test";
import { asOf, DAYS, OPENING, record } from "./shared-financial-governance.ts";

test("an old report can be reproduced and a new one sees the correction", () => {
  assert.equal(asOf(OPENING, 5, 10)?.value, 40);
  assert.equal(asOf(OPENING, 5, 11)?.value, 50);
  assert.equal(asOf(OPENING, 9, 14)?.value, 60);
  assert.equal(asOf(OPENING, 5, 0), undefined);
});
test("adding a correction never changes an earlier answer", () => {
  const next = record(OPENING, { value: 75, from: 2, to: 6, known: 12, why: "" });
  for (let k = 1; k < 12; k++) for (let a = 1; a <= DAYS; a++) assert.equal(asOf(next, a, k), asOf(OPENING, a, k));
  assert.equal(asOf(next, 3, 12)?.value, 75);
  assert.equal(record(OPENING, { value: 1, from: 1, to: 2, known: 3, why: "" }), OPENING);
});

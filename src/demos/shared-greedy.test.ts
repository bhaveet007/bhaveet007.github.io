import assert from "node:assert/strict";
import test from "node:test";
import { best, greedy, randomDay, RULES, score, TRAPS, type Goal, type Meeting } from "./shared-greedy.ts";
const slow = (all: Meeting[], goal: Goal) => { let top = 0; for (let m = 0; m < 1 << all.length; m++) { const s = all.filter((_, i) => m & (1 << i)); if (s.every((a, i) => s.every((b, j) => i >= j || a.end <= b.start || b.end <= a.start))) top = Math.max(top, score(s, goal)); } return top; };
test("the table is optimal, and finishing first is optimal for count", () => {
  for (let s = 1; s < 60; s++) { const d = randomDay(s); for (const g of ["count", "value"] as Goal[]) assert.equal(score(best(d, g), g), slow(d, g)); assert.equal(greedy(d, RULES[0].key).length, slow(d, "count")); }
});
test("each trap catches the rule it is meant for", () => {
  const n = (d: Meeting[], r: number, g: Goal) => score(greedy(d, RULES[r].key), g);
  assert.ok(n(TRAPS.short, 2, "count") < score(best(TRAPS.short, "count"), "count")); assert.ok(n(TRAPS.long, 1, "count") < score(best(TRAPS.long, "count"), "count")); assert.ok(n(TRAPS.value, 0, "value") < score(best(TRAPS.value, "value"), "value"));
});

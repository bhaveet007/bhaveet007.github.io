import assert from "node:assert/strict";
import { test } from "node:test";
import { emi, flat, interest, schedule, totalInterest } from "./shared-loans.ts";

test("known values", () => {
  assert.equal(emi(10_000_000, 1200, 12), 888_500); // 8,884.88 rounded up to a rupee
  assert.equal(interest(10_000_000, 1200), 100_000);
  assert.ok(Math.abs(flat(10_000_000, 1200, 24).equivalent - 21.57) < 0.05);
});
test("every schedule closes at zero and each row adds up", () => {
  for (const p of [10_000_00, 5_00_000_00, 50_00_000_00]) for (const bps of [0, 700, 1235, 2400]) for (const n of [6, 60, 240]) for (const mode of ["shorter", "lower"] as const) {
    const rows = schedule(p, bps, n, { month: 5, amount: Math.floor(p / 7), mode });
    assert.equal(rows.at(-1)!.closing, 0);
    assert.equal(rows.reduce((a, r) => a + r.principal + r.prepaid, 0), p);
    assert.ok(rows.every((r) => Number.isSafeInteger(r.closing) && r.closing >= 0 && r.payment === r.interest + r.principal && r.principal >= 0));
  }
});
test("shortening the term saves more interest than lowering the instalment", () => {
  const run = (mode: "shorter" | "lower") => totalInterest(schedule(5_00_000_00, 1200, 60, { month: 12, amount: 1_00_000_00, mode }));
  assert.ok(run("shorter") < run("lower") && run("lower") < totalInterest(schedule(5_00_000_00, 1200, 60)));
});

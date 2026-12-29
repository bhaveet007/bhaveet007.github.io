import assert from "node:assert/strict";
import { test } from "node:test";
import { estimate, short, simulate } from "./shared-design-method.ts";
const plan = { users: 10, actions: 20, peak: 3, kilobytes: 2, writes: 10, days: 365, latency: 200, slots: 50, busy: 60 };
test("the arithmetic matches a hand calculation", () => { const e = estimate(plan); assert.equal(Math.round(e.average), 2315); assert.equal(Math.round(e.peak), 6944); assert.equal(Math.round(e.inFlight), 1389); assert.equal(e.servers, 47); assert.equal(e.bytesPerDay, 4e10); });
test("measured concurrency agrees with Little's law", () => { for (const [rate, sec] of [[100, 0.2], [50, 0.5], [400, 0.05]]) { const m = simulate(rate, sec, 1000); assert.ok(Math.abs(m.average / (rate * sec) - 1) < 0.08, `${m.average}`); assert.ok(m.most > m.average); } });
test("running hotter exceeds the slots more often", () => assert.ok(simulate(225, 0.2, 50).over > simulate(150, 0.2, 50).over));
test("short numbers keep their unit", () => { assert.equal(short(4e10, "B"), "40 GB"); assert.equal(short(2315), "2.3 k"); assert.equal(short(12), "12"); });

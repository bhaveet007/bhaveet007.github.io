import assert from "node:assert/strict";
import { test } from "node:test";
import { explore, finished, LEVELS, open, SCENARIOS, step, waits } from "./shared-databases.ts";
const allowed = { dirty: [1, 0, 0, 0], repeat: [1, 1, 0, 0], phantom: [1, 1, 0, 0], lost: [1, 1, 0, 0], skew: [1, 1, 1, 0] };
test("each level allows exactly the expected anomalies over every order", () => {
  for (const [k, row] of Object.entries(allowed)) LEVELS.forEach((l, i) => { const e = explore(SCENARIOS[k as keyof typeof SCENARIOS], l); assert.ok(e.orders > 1); assert.equal(Number(e.broken > 0), row[i], `${k} at ${l}`); });
});
test("the preset order shows each anomaly at the weakest level", () => { for (const s of Object.values(SCENARIOS)) { const d = s.order.reduce((d, i) => step(d, s, i), open(s, "uncommitted")); assert.ok(finished(d)); assert.ok(s.broken(d)); } });
test("a second writer waits for the first", () => { const s = SCENARIOS.lost, d = [0, 1, 0].reduce((d, i) => step(d, s, i), open(s, "committed")); assert.ok(waits(d, s, 1)); assert.equal(step(d, s, 1), d); });
test("serializable still lets one of the two through", () => { const s = SCENARIOS.skew, d = s.order.reduce((d, i) => step(d, s, i), open(s, "serializable")); assert.deepEqual(d.txns.map((t) => t.status), ["committed", "aborted"]); });

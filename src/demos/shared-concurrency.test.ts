import assert from "node:assert/strict";
import { test } from "node:test";
import { explore, play } from "./shared-concurrency.ts";
test("without protection only the two serial orders are right", () => assert.deepEqual(explore("none"), { orders: 20, right: 2 }));
test("a lock or compare-and-swap makes every order right", () => { for (const m of ["lock", "cas"] as const) { const e = explore(m); assert.ok(e.orders >= 2); assert.equal(e.right, e.orders); } });
test("the classic interleaving loses an update", () => assert.equal(play("none", "ABABAB").value, 1));
test("compare-and-swap retries after a conflict", () => { const w = play("cas", "ABABABBBB"); assert.equal(w.value, 2); assert.equal(w.threads[1].retries, 1); });

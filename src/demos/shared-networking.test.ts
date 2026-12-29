import assert from "node:assert/strict";
import { test } from "node:test";
import { TOTAL, transfer } from "./shared-networking.ts";
test("without loss HTTP/2 and HTTP/3 behave the same", () => assert.deepEqual(transfer("h2", [], 8).finish, transfer("h3", [], 8).finish));
test("one lost packet delays one HTTP/3 stream but holds up others on HTTP/2", () => {
  const clean = transfer("h3", [], 8).finish, h3 = transfer("h3", [9], 8).finish, h2 = transfer("h2", [9], 8).finish;
  assert.equal(h3.filter((t, i) => t !== clean[i]).length, 1); assert.ok(h2.filter((t, i) => t !== clean[i]).length > 1);
});
test("HTTP/3 is never slower than HTTP/2 in this model", () => { for (let i = 0; i < TOTAL; i++) for (let j = 0; j < TOTAL; j++) { const a = transfer("h3", [i, j], 6).finish, b = transfer("h2", [i, j], 6).finish; a.forEach((t, f) => assert.ok(t <= b[f])); } });
test("HTTP/1.1 leaves the line idle for a round trip between files", () => assert.ok(Math.max(...transfer("h1", [], 8).finish) >= Math.max(...transfer("h2", [], 8).finish) + 3 * (8 - 1)));

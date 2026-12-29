import assert from "node:assert/strict";
import { test } from "node:test";
import { combinations, plain, shuffle, survivors } from "./shared-scalability.ts";

test("plain sharding loses the whole group", () => {
  const lost = survivors(plain(48, 16, 4), 0).filter((n) => n === 0).length;
  assert.equal(lost, 12);
});
test("shuffled shards hold distinct workers and repeat for a seed", () => {
  const s = shuffle(100, 12, 4, 7);
  assert.ok(s.every((x) => new Set(x).size === 4 && x.every((w) => w >= 0 && w < 12)));
  assert.deepEqual(s, shuffle(100, 12, 4, 7));
});
test("full overlap is about as rare as one in C(n, k)", () => {
  assert.equal(combinations(8, 2), 28);
  assert.equal(combinations(16, 4), 1820);
  const s = shuffle(20001, 8, 2, 3), share = (survivors(s, 0).filter((n) => n === 0).length - 1) / 20000;
  assert.ok(Math.abs(share - 1 / 28) < 0.006, String(share));
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { decode, encode, inv, mul } from "./shared-storage-at-scale.ts";

test("every non-zero byte has an inverse", () => { for (let i = 1; i < 256; i++) assert.equal(mul(i, inv(i)), 1); });
test("every survivable loss rebuilds, for each layout the demo offers", () => {
  const data = new TextEncoder().encode("Disks fail. ₹ and data stay.");
  for (let k = 2; k <= 6; k++) for (let m = 1; m <= 4; m++) {
    const shards = encode(data, k, m);
    for (let lost = 0; lost < 1 << (k + m); lost++) {
      const kept = shards.map((s, i) => ((lost >> i) & 1 ? null : s)), alive = kept.filter(Boolean).length, out = decode(kept, k, data.length);
      if (alive < k) assert.equal(out, null); else assert.deepEqual(out, data);
    }
  }
});

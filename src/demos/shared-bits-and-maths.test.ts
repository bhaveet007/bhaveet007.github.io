import assert from "node:assert/strict";
import test from "node:test";
import { apply, bits, popcount, signed } from "./shared-bits-and-maths.ts";
test("add and subtract agree with Int8Array and Uint8Array for all inputs", () => {
  for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) for (const op of ["add", "sub"] as const) {
    const r = apply(op, a, b), sa = Int8Array.of(a)[0], sb = Int8Array.of(b)[0], want = op === "add" ? sa + sb : sa - sb, plain = op === "add" ? a + b : a - b;
    assert.equal(signed(r.result), Int8Array.of(want)[0]); assert.equal(r.overflow, want > 127 || want < -128); assert.equal(r.carry, plain > 255 || plain < 0);
  }
});
test("shifts, not and counting", () => { assert.equal(signed(apply("sar", 0b11110000, 2).result), -4); assert.equal(apply("shr", 0b11110000, 2).result, 60); assert.equal(apply("shl", 129, 1).result, 2); assert.equal(apply("not", 0, 0).result, 255); assert.equal(popcount(0b1011), 3); assert.deepEqual(bits(5), [0, 0, 0, 0, 0, 1, 0, 1]); });

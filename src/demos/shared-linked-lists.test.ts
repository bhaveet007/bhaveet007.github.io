import assert from "node:assert/strict";
import test from "node:test";
import { create, order, read, TAIL, write, HEAD } from "./shared-linked-lists.ts";
import { rng } from "./shared-problem-solving.ts";
test("keeps recency order and evicts the oldest", () => {
  let c = create(3); for (const k of ["A", "B", "C"]) c = write(c, k, k);
  c = read(c, "A"); assert.deepEqual(order(c), ["A", "C", "B"]);
  c = write(c, "D", "D"); assert.deepEqual(order(c), ["D", "A", "C"]); assert.equal(read(c, "B").misses, 1);
});
test("matches a plain array model and keeps both directions linked", () => {
  const r = rng(1); let c = create(4), model: string[] = [];
  for (let i = 0; i < 500; i++) {
    const k = "ABCDEFG"[Math.floor(r() * 7)], w = r() < 0.5;
    if (w || model.includes(k)) model = [k, ...model.filter((x) => x !== k)].slice(0, 4);
    c = w ? write(c, k, "v") : read(c, k);
    assert.deepEqual(order(c), model);
    const back: string[] = []; for (let x = c.map.get(TAIL)!.prev; x !== HEAD; x = c.map.get(x)!.prev) back.unshift(x);
    assert.deepEqual(back, model);
  }
});

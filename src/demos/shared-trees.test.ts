import assert from "node:assert/strict";
import test from "node:test";
import { empty, insert, levels, path, scan } from "./shared-trees.ts";
import { shuffle } from "./shared-problem-solving.ts";
test("stays balanced, ordered and linked through many inserts", () => {
  for (const max of [2, 3, 4, 5]) {
    let t = empty(max); const all = shuffle(Array.from({ length: 80 }, (_, i) => i), max);
    all.forEach((k, i) => {
      t = insert(t, k); const rows = levels(t), leaves = rows.at(-1)!, have = all.slice(0, i + 1).sort((a, b) => a - b);
      assert.ok(leaves.every((l) => !l.kids.length)); assert.deepEqual(leaves.flatMap((l) => l.keys), have); assert.deepEqual(scan(t, -1, 99).keys, have);
      rows.flat().forEach((n) => { assert.ok(n.keys.length <= max); if (n.kids.length) assert.equal(n.kids.length, n.keys.length + 1); });
    });
    for (const k of all) assert.ok(path(t, k).at(-1)!.keys.includes(k));
    assert.deepEqual(scan(t, 10, 14).keys, [10, 11, 12, 13, 14]); assert.equal(insert(t, 5).fresh.length, 0);
  }
});

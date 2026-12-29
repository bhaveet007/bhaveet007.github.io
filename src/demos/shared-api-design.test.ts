import assert from "node:assert/strict";
import { test } from "node:test";
import { walk } from "./shared-api-design.ts";
test("the cursor never repeats or misses a row", () => { for (let s = 3; s <= 8; s++) for (let a = 0; a <= 4; a++) for (let r = 0; r <= 3; r++) { const w = walk("cursor", s, a, r); assert.equal(w.repeats, 0); assert.deepEqual(w.missed, []); } });
test("offsets repeat rows after inserts", () => assert.equal(walk("offset", 5, 2, 0).repeats, 4));
test("offsets skip rows after deletes", () => assert.deepEqual(walk("offset", 5, 0, 2).missed, [35, 34, 28, 27]));
test("both agree when nothing changes", () => assert.deepEqual(walk("offset", 5, 0, 0), walk("cursor", 5, 0, 0)));

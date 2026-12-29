import assert from "node:assert/strict";
import test from "node:test";
import { makeInput, race, type Shape } from "./shared-sorting-and-searching.ts";
test("every sort sorts every shape", () => {
  for (const shape of ["random", "nearly", "reversed", "repeats"] as Shape[]) for (const n of [10, 37, 300]) { const a = makeInput(shape, n), want = [...a].sort((x, y) => x - y); for (const r of race(a)) assert.deepEqual(r.output, want, `${r.name} ${shape}`); }
});
test("first-item quick sort is quadratic on reversed input", () => { assert.equal(race(makeInput("reversed", 200))[3].compares, (200 * 199) / 2); });

import assert from "node:assert/strict";
import test from "node:test";
import { solve, trace } from "./shared-backtracking.ts";
test("both searches find the known number of solutions", () => {
  [[4, 2], [5, 10], [6, 4], [7, 40], [8, 92]].forEach(([n, want]) => { const a = solve(n, true), b = solve(n, false); assert.equal(a.solutions.length, want); assert.deepEqual(a.solutions, b.solutions); assert.ok(a.placed < b.placed); assert.deepEqual(trace(n).at(-1)!.cols, a.solutions[0]); });
});

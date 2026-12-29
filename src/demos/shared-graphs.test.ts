import assert from "node:assert/strict";
import test from "node:test";
import { around, search, type Grid } from "./shared-graphs.ts";
import { rng } from "./shared-problem-solving.ts";
/** Relaxes until nothing changes: slow and independent of the code under test. */
function truth(g: Grid) { const d = g.cost.map(() => Infinity); d[g.start] = 0; for (let again = true; again; ) { again = false; d.forEach((x, c) => { for (const n of around(g, c)) if (x + g.cost[n] < d[n]) { d[n] = x + g.cost[n]; again = true; } }); } return d[g.goal]; }
test("Dijkstra and A* find the cheapest route, and BFS the fewest steps", () => {
  const r = rng(2);
  for (let t = 0; t < 200; t++) {
    const w = 8, h = 6, cost = Array.from({ length: w * h }, () => { const x = r(); return x < 0.25 ? Infinity : x < 0.5 ? 5 : 1; }); cost[0] = cost[47] = 1;
    const g = { w, h, cost, start: 0, goal: 47 }, best = truth(g), d = search(g, "dijkstra"), a = search(g, "astar"), b = search(g, "bfs");
    for (const x of [d, a]) assert.equal(x.cost ?? Infinity, best);
    if (d.cost !== null) { assert.ok(b.path.length <= d.path.length && b.cost! >= d.cost); assert.equal(d.path.slice(1).reduce((s, c) => s + cost[c], 0), d.cost); const flat = { ...g, cost: cost.map((c) => (c === 5 ? 1 : c)) }; assert.equal(b.path.length - 1, truth(flat)); }
  }
});

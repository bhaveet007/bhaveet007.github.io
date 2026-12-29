import assert from "node:assert/strict";
import { test } from "node:test";
import { canSend, compare, PROCESSES, reaches, SLOTS, stamp, type Message } from "./shared-papers-and-books.ts";
const all = Array.from({ length: PROCESSES * SLOTS }, (_, i) => ({ p: i % PROCESSES, at: Math.floor(i / PROCESSES) }));
test("vector clocks agree with following the arrows, for many diagrams", () => {
  let seed = 1; const r = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let k = 0; k < 60; k++) {
    const ms: Message[] = []; for (let i = 0; i < 6; i++) { const from = all[r(all.length)], to = all[r(all.length)]; if (canSend(ms, from, to)) ms.push({ from, to }); }
    const g = stamp(ms);
    for (const a of all) for (const b of all) { const v = compare(g[a.p][a.at].vector, g[b.p][b.at].vector); assert.equal(v === "before" || v === "same", reaches(ms, a, b)); if (v === "before") assert.ok(g[a.p][a.at].lamport < g[b.p][b.at].lamport); }
  }
});
test("Lamport numbers can order events that are concurrent", () => { const g = stamp([]); assert.ok(g[0][0].lamport < g[1][3].lamport); assert.equal(compare(g[0][0].vector, g[1][3].vector), "concurrent"); });

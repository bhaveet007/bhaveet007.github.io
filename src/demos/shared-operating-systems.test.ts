import assert from "node:assert/strict";
import { test } from "node:test";
import { count, PATTERNS, POLICIES, run } from "./shared-operating-systems.ts";
const faults = (refs: number[], f: number, p: (typeof POLICIES)[number]) => count(run(refs, f, 2, p), "fault");
test("FIFO shows Belady's anomaly: more memory, more faults", () => { assert.equal(faults(PATTERNS.belady.refs, 3, "fifo"), 9); assert.equal(faults(PATTERNS.belady.refs, 4, "fifo"), 10); });
test("LRU never gets worse with more frames, and nothing beats the best policy", () => {
  for (const { refs } of Object.values(PATTERNS)) for (let f = 2; f < 7; f++) { assert.ok(faults(refs, f + 1, "lru") <= faults(refs, f, "lru")); for (const p of POLICIES) assert.ok(faults(refs, f, "best") <= faults(refs, f, p)); }
});
test("the TLB never holds a page that is not in memory", () => { for (const p of POLICIES) for (const a of run(PATTERNS.mixed.refs, 3, 3, p)) for (const t of a.tlb) assert.ok(a.frames.includes(t)); });

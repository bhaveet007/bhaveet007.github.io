import assert from "node:assert/strict";
import test from "node:test";
import { windows } from "./shared-arrays-and-strings.ts";
import { rng } from "./shared-problem-solving.ts";
const slow = (s: string[], k: number) => { let b = 0; for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) if (new Set(s.slice(i, j)).size <= k) b = Math.max(b, j - i); return b; };
test("matches a check of every substring and stays under 2n moves", () => {
  const r = rng(3);
  for (let i = 0; i < 200; i++) { const s = Array.from({ length: 1 + (i % 15) }, () => "abcd"[Math.floor(r() * 4)]), k = 1 + (i % 3), w = windows(s, k), [a, b] = w.at(-1)!.best; assert.equal(b - a, slow(s, k)); assert.ok(w.length <= 2 * s.length); }
});

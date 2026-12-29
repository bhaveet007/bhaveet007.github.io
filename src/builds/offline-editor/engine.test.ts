import assert from "node:assert/strict";
import { test } from "node:test";
import { applyOp, compareTrees, createDoc, difference, merkle, type Doc } from "./doc.ts";
import { advance, cleanUp, converged, createWorld, damage, deviceOf, graphemes, history, keyOf, lostFrom, parse, redo, replace, setOnline, setText, setTitle, textOf, tombstones, undo, visible, walk, type Op, type World } from "./engine.ts";

const S = ["Asha", "Ravi", "Meera"];
function dice(seed: number) { let a = seed * 7919 + 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const text = (w: World, s: string) => textOf(deviceOf(w, s).doc);
const BITS = ["a", "b ", "cd", "é", "👩‍👩‍👧", "🇮🇳", "क्षि", "\n", "word"];
/** Random edits, undo, partitions, loss, repeats, reordering and clean-up, then everyone reconnects. */
function chaos(seed: number, steps = 120, clean = true): World {
  const r = dice(seed), w = createWorld(S, seed, { loss: 0.25, duplicate: 0.25, skew: [0, 200_000, -50_000] });
  for (let i = 0; i < steps; i++) {
    const site = S[Math.floor(r() * 3)], n = visible(deviceOf(w, site).doc).length, x = r();
    if (x < 0.5) replace(w, site, Math.floor(r() * (n + 1)), 0, BITS[Math.floor(r() * BITS.length)]);
    else if (x < 0.65) replace(w, site, Math.floor(r() * n), Math.ceil(r() * 4), r() < 0.3 ? "zz" : "");
    else if (x < 0.73) undo(w, site); else if (x < 0.78) redo(w, site);
    else if (x < 0.82) setTitle(w, site, `title ${i}`);
    else if (x < 0.94) setOnline(w, site, r() < 0.5);
    else if (clean) cleanUp(w, site);
    advance(w, r() * 500);
  }
  for (const s of S) setOnline(w, s, true);
  advance(w, 30_000);
  return w;
}
test("every device ends with the same document, whatever the network does", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const w = chaos(seed);
    assert.ok(converged(w), `seed ${seed}: ${S.map((s) => JSON.stringify(text(w, s))).join(" / ")}`);
    assert.equal(new Set(w.devices.map((d) => d.doc.title.value)).size, 1);
    assert.ok(!w.log.some((e) => e.text.includes("damage")), "no device ever needed a repair");
  }
});
test("clean-up removes every tombstone nothing hangs from, and never changes the text", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const w = chaos(seed), before = text(w, "Asha");
    for (const s of S) cleanUp(w, s);
    advance(w, 20_000);
    assert.ok(converged(w)); assert.equal(text(w, "Asha"), before);
    for (const d of w.devices) {
      const seen = new Set(visible(d.doc).map((n) => n.key));
      for (const n of walk(d.doc)) if (!seen.has(n.key)) assert.ok(n.left.length + n.right.length > 0, `seed ${seed}: a bare tombstone stayed`);
      assert.equal(d.log.length, 0);
    }
    replace(w, "Ravi", 0, 0, "still works "); advance(w, 5000);
    assert.ok(converged(w)); assert.equal(text(w, "Meera"), "still works " + before);
  }
});
test("nothing is cleared while a device is away, and its late edits still fit", () => {
  const w = createWorld(S); replace(w, "Asha", 0, 0, "abcdef"); advance(w, 3000);
  setOnline(w, "Meera", false);
  replace(w, "Meera", 3, 0, "X"); replace(w, "Asha", 1, 4, ""); advance(w, 3000);
  for (const s of S) cleanUp(w, s);
  advance(w, 5000);
  const kept = () => walk(deviceOf(w, "Asha").doc).map((n) => n.text).join("");
  assert.equal(kept(), "abcdef");
  setOnline(w, "Meera", true); advance(w, 5000);
  assert.deepEqual(S.map((s) => text(w, s)), ["aXf", "aXf", "aXf"]);
  assert.equal(kept(), "aXf", "the deleted letters are gone once everyone agrees");
  assert.equal(tombstones(deviceOf(w, "Asha")), 4, "their places stay, because f still hangs from them");
});

const apply = (ops: Op[]): Doc => { const d = createDoc(); for (const o of ops) applyOp(d, o); return d; };
test("changes commute and repeat safely in any order that respects cause and effect", () => {
  for (let seed = 1; seed <= 150; seed++) {
    const ops = deviceOf(chaos(seed, 60, false), "Asha").log, r = dice(seed), want = merkle(apply(ops))[0][0];
    for (let k = 0; k < 4; k++) {
      const left = [...ops], done = new Set<string>(), order: Op[] = [];
      while (left.length) {
        const ready = left.filter((o) => o.parents.every((p) => done.has(p))), o = ready[Math.floor(r() * ready.length)];
        left.splice(left.indexOf(o), 1); done.add(keyOf(o)); order.push(o);
        if (r() < 0.3) order.push(order[Math.floor(r() * order.length)]);
      }
      assert.equal(merkle(apply(order))[0][0], want, `seed ${seed}`);
    }
  }
});
test("runs typed at the same place never interleave, forwards or backwards", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = dice(seed), w = createWorld(S, seed), runs = ["AAAAAA", "BBBBBB", "CCCCCC"];
    replace(w, "Asha", 0, 0, "(..)"); advance(w, 3000);
    for (const s of S) setOnline(w, s, false);
    const back = S.map(() => r() < 0.5);
    for (let i = 0; i < 6; i++) S.forEach((s, j) => replace(w, s, back[j] ? 2 : 2 + i, 0, runs[j][i]));
    for (const s of S) setOnline(w, s, true);
    advance(w, 5000);
    assert.match(text(w, "Asha"), /^\(\.(A{6}B{6}C{6}|A{6}C{6}B{6}|B{6}A{6}C{6}|B{6}C{6}A{6}|C{6}A{6}B{6}|C{6}B{6}A{6})\.\)$/);
  }
});

test("undo reverses only your own changes", () => {
  const w = createWorld(S); replace(w, "Asha", 0, 0, "hello"); advance(w, 2000);
  replace(w, "Ravi", 5, 0, " there"); advance(w, 2000);
  undo(w, "Asha"); advance(w, 2000); assert.equal(text(w, "Meera"), " there");
  redo(w, "Asha"); advance(w, 2000); assert.equal(text(w, "Meera"), "hello there");
  assert.equal(undo(w, "Meera"), false, "Meera has nothing to undo");
});
test("undoing a deletion does not bring back what someone else also deleted", () => {
  const w = createWorld(S); replace(w, "Asha", 0, 0, "abcd"); advance(w, 2000);
  setOnline(w, "Ravi", false);
  replace(w, "Asha", 0, 3, ""); replace(w, "Ravi", 1, 1, "");
  setOnline(w, "Ravi", true); advance(w, 3000);
  undo(w, "Asha"); advance(w, 2000);
  assert.equal(text(w, "Ravi"), "acd");
  redo(w, "Asha"); advance(w, 2000); assert.equal(text(w, "Ravi"), "d");
});
test("undoing everything returns to an empty page, and redoing returns the text", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const r = dice(seed), w = createWorld(["Asha"], seed);
    for (let i = 0; i < 30; i++) { const n = visible(deviceOf(w, "Asha").doc).length; if (r() < 0.7) replace(w, "Asha", Math.floor(r() * (n + 1)), 0, BITS[Math.floor(r() * BITS.length)]); else replace(w, "Asha", Math.floor(r() * n), 3, ""); advance(w, r() * 2000); }
    const end = text(w, "Asha"); let k = 0;
    while (undo(w, "Asha")) k++;
    assert.equal(text(w, "Asha"), "");
    while (redo(w, "Asha")) k--;
    assert.equal(text(w, "Asha"), end); assert.equal(k, 0);
  }
});

test("typed text is split into whole visible characters", () => {
  assert.deepEqual(graphemes("é👩‍👩‍👧🇮🇳क्षि"), ["é", "👩‍👩‍👧", "🇮🇳", "क्षि"]);
  assert.deepEqual(difference(["e"], "é"), { from: 0, remove: 1, insert: "é" });
  assert.deepEqual(difference(["a", "a"], "aaa"), { from: 2, remove: 0, insert: "a" });
  assert.deepEqual(difference(["🇮🇳", "x"], "🇮🇹x"), { from: 0, remove: 1, insert: "🇮🇹" });
  const w = createWorld(S), r = dice(5); let now = "";
  for (let i = 0; i < 400; i++) { const g = graphemes(now), a = Math.floor(r() * (g.length + 1)); g.splice(a, Math.floor(r() * 3), BITS[Math.floor(r() * BITS.length)], r() < 0.2 ? "\u0301" : ""); now = g.join(""); setText(w, "Asha", now); assert.equal(text(w, "Asha"), now); advance(w, 100); }
  advance(w, 5000); assert.equal(text(w, "Ravi"), now);
});
test("the title goes to the later edit even when a clock is wrong", () => {
  const w = createWorld(S, 1, { skew: [0, 0, 180_000] });
  setTitle(w, "Meera", "from a fast clock"); advance(w, 2000);
  setTitle(w, "Asha", "after seeing it"); advance(w, 2000);
  assert.equal(deviceOf(w, "Ravi").doc.title.value, "after seeing it");
});
test("only missing changes are sent", () => {
  const w = createWorld(S); replace(w, "Asha", 0, 0, "x".repeat(200)); advance(w, 3000);
  setOnline(w, "Ravi", false); replace(w, "Ravi", 0, 0, "abc"); const before = w.opsSent;
  setOnline(w, "Ravi", true); advance(w, 5000);
  assert.ok(converged(w)); assert.ok(w.opsSent - before <= 24, `${w.opsSent - before} changes sent for 3 new ones`);
});
test("a damaged copy is found by its hash and repaired from the log", () => {
  for (const clean of [false, true]) {
    const w = createWorld(S); replace(w, "Asha", 0, 0, "The quick brown fox jumps over the lazy dog"); advance(w, 3000);
    if (clean) { for (const s of S) cleanUp(w, s); advance(w, 3000); replace(w, "Ravi", 3, 0, " very"); advance(w, 2000); }
    const want = text(w, "Asha"), tree = merkle(deviceOf(w, "Asha").doc);
    damage(w, "Ravi"); assert.notEqual(text(w, "Ravi"), want);
    const diff = compareTrees(tree, merkle(deviceOf(w, "Ravi").doc));
    assert.equal(diff.leaves.length, 1); assert.ok(diff.compared < tree.flat().length);
    advance(w, 3000); assert.equal(text(w, "Ravi"), want); assert.equal(text(w, "Asha"), want);
  }
});
test("saving whole files loses text that merging keeps", () => {
  const w = createWorld(S); replace(w, "Asha", 0, 0, "Bring: rope"); advance(w, 2000);
  setOnline(w, "Asha", false); setOnline(w, "Ravi", false);
  replace(w, "Asha", 11, 0, ", torch"); advance(w, 1000); replace(w, "Ravi", 11, 0, ", water");
  setOnline(w, "Asha", true); setOnline(w, "Ravi", true); advance(w, 4000);
  for (const s of S) { const d = deviceOf(w, s); assert.match(textOf(d.doc), /torch/); assert.match(textOf(d.doc), /water/); assert.equal(d.saved.chars.map((c) => c.text).join(""), "Bring: rope, water"); assert.equal(lostFrom(d).map((n) => n.text).join(""), ", torch"); }
  assert.equal(parse("a.b.3").seq, 3);
});
test("the drawn history covers every change once and always points backwards", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const w = chaos(seed, 60, false), all = history(w), column = new Map(all.map((c) => [c.id, c.column]));
    assert.equal(all.reduce((n, c) => n + c.ops.length, 0), deviceOf(w, "Asha").log.length);
    for (const c of all) for (const f of c.from) assert.ok(column.get(f)! < c.column);
    assert.equal(new Set(all.map((c) => `${c.site}${c.column}`)).size, all.length, "no two boxes share a place");
  }
});

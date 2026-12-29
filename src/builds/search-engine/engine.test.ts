import { readFileSync } from "node:fs";
import meta from "./meta.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { CORPUS, type Doc } from "./corpus.ts";
import { evaluate, fuse, gather, grade, highlight, phraseAt, search, searchShard, suggest, understand, type Options } from "./engine.ts";
import { JUDGED } from "./queries.ts";
import { build, createIndex, liveDocs, merge, mergeAll, mergePlan, MAX_SEGMENTS, put, refresh, remove, type Index } from "./store.ts";
import { analyse, buildTrie, fuzzy, stem } from "./text.ts";
import { buildHnsw, dot, exact, fitLsa, measureRecall, random } from "./vector.ts";

const near = (a: number, b: number, msg?: string) => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ""} ${a} vs ${b}`);
const lexical = (x: Index, q: string, stats: "global" | "local" = "global") => {
  const shards = x.shards, c = understand(shards, q), all = gather(shards, c);
  return shards.flatMap((s) => searchShard(s, c, stats === "global" ? all : gather([s], c)).hits).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1)).map((h) => [h.id, h.score.toFixed(9)]);
};
const QUERIES = JUDGED.map((j) => j.query);
const full: Options = { method: "fused", stats: "global", ef: 40, top: 10 };

test("corpus and labels are sound", () => {
  assert.ok(CORPUS.length >= 60 && CORPUS.length <= 120);
  assert.equal(new Set(CORPUS.map((d) => d.id)).size, CORPUS.length);
  for (const j of JUDGED) for (const id of Object.keys(j.labels)) assert.ok(CORPUS.some((d) => d.id === id), id);
});
test("stemming joins the forms of a word and leaves short ones alone", () => {
  for (const [a, b] of [["retries", "retry"], ["caching", "cache"], ["stopped", "stop"], ["queues", "queue"], ["failed", "failing"], ["indexes", "index"], ["expired", "expires"]]) assert.equal(stem(a), stem(b), a);
  for (const w of ["need", "status", "string", "access"]) assert.equal(stem(w), w);
});
test("stop words keep their position", () => assert.deepEqual(analyse("Time to live").map((t) => [t.word, t.pos]), [["time", 0], ["live", 2]]));

test("trie walk finds exactly what brute-force edit distance finds", () => {
  const osa = (a: string, b: string) => { const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j))); for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } return d[a.length][b.length]; };
  for (let seed = 1; seed <= 60; seed++) {
    const r = random(seed), word = () => Array.from({ length: 1 + Math.floor(r() * 6) }, () => "abc"[Math.floor(r() * 3)]).join(""), words = [...new Set(Array.from({ length: 60 }, word))], trie = buildTrie(words);
    for (let i = 0; i < 10; i++) { const q = word(), max = Math.floor(r() * 3), want = words.map((w) => [w, osa(q, w)] as const).filter(([, d]) => d <= max).sort(); assert.deepEqual([...fuzzy(trie, q, max)].sort(), want); }
  }
});

test("random edits: search sees exactly the refreshed documents, whatever was merged", () => {
  for (let seed = 1; seed <= 80; seed++) {
    const r = random(seed), pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
    let x = createIndex(1 + Math.floor(r() * 4)), visible = new Map<string, Doc>();
    const latest = new Map<string, Doc>();
    for (let step = 0; step < 60; step++) {
      const before = x, segments = x.shards.flatMap((s) => s.segments), kept = segments.map((g) => [g.docs.length, g.dead.size, g.postings.size]), a = r();
      if (a < 0.5) { const d = { ...pick(CORPUS), body: pick(CORPUS).body }; latest.set(d.id, d); x = put(x, d); }
      else if (a < 0.65) { const id = pick(CORPUS).id; latest.delete(id); x = remove(x, id); }
      else if (a < 0.85) { x = refresh(x); visible = new Map(latest); }
      else if (a < 0.95) x = merge(x);
      else x = mergeAll(x);
      assert.deepEqual(segments.map((g) => [g.docs.length, g.dead.size, g.postings.size]), kept, "a sealed segment changed");
      if (a >= 0.85) assert.deepEqual(liveDocs(x).map((d) => d.id).sort(), liveDocs(before).map((d) => d.id).sort(), "a merge changed the result set");
      assert.deepEqual(liveDocs(x).map((d) => `${d.id}${d.body}`).sort(), [...visible.values()].map((d) => `${d.id}${d.body}`).sort());
      for (const g of x.shards.flatMap((s) => s.segments)) for (const list of g.postings.values()) list.forEach((p, i) => { assert.ok(!i || list[i - 1].doc < p.doc); assert.ok(p.pos.every((v, j) => !j || p.pos[j - 1] < v)); });
      const q = pick(["database", "cache key", "payment"]), terms = analyse(q).map((t) => t.term), hits = lexical(x, q).map(([id]) => id);
      if (terms.every((t) => x.shards.some((s) => s.segments.some((g) => g.postings.has(t))))) assert.deepEqual([...hits].sort(), [...visible.values()].filter((d) => analyse(`${d.title} . ${d.body}`).some((t) => terms.includes(t.term))).map((d) => d.id).sort());
    }
    // Once everything is merged, scores must equal those of an index built fresh from the same documents.
    x = mergeAll(refresh(x));
    const fresh = build([...latest.values()], 1);
    for (const q of ["database pool", "retry payment", "\"connection pool\""]) assert.deepEqual(lexical(x, q), lexical(fresh, q), `seed ${seed}`);
  }
});
test("the merge policy settles and respects the segment limit", () => {
  let x = build(CORPUS, 3, 6), rounds = 0;
  while (mergePlan(x)) { x = merge(x); assert.ok(++rounds < 100); }
  assert.ok(x.shards.every((s) => s.segments.length <= MAX_SEGMENTS));
  assert.equal(liveDocs(x).length, CORPUS.length);
});
test("global statistics make a sharded index rank like a single one, local ones do not", () => {
  const one = build(CORPUS, 1), five = build(CORPUS, 5);
  for (const q of QUERIES) assert.deepEqual(lexical(five, q), lexical(one, q), q);
  assert.ok(QUERIES.some((q) => JSON.stringify(lexical(five, q, "local")) !== JSON.stringify(lexical(one, q))));
});
test("phrases need neighbours in order, and never cross from title to body", () => {
  const x = build([{ id: "a", title: "Red", body: "Blue car. Fast blue car" }, { id: "b", title: "Plain", body: "car blue" }, { id: "c", title: "Slow", body: "blue old car" }], 1), g = x.shards[0].segments[0];
  assert.deepEqual(lexical(x, "\"blue car\"").map(([id]) => id), ["a"]);
  assert.equal(phraseAt(g, 0, [{ term: stem("blue"), at: 0 }, { term: "car", at: 1 }]).length, 2);
  assert.deepEqual(lexical(x, "\"red blue\""), []);
});
test("every explanation adds up to the score it explains", () => {
  const x = build(CORPUS, 3, 24), m = fitLsa(liveDocs(x));
  for (const q of QUERIES) for (const method of ["bm25", "vector", "fused"] as const) for (const h of search(x, m, q, { ...full, method }).hits) {
    if (h.lexical) near(h.lexical.hit.parts.reduce((n, p) => n + p.score, 0), h.lexical.hit.score, q);
    if (h.semantic) near(h.semantic.hit.parts.reduce((n, p) => n + p.score, 0), h.semantic.hit.score, q);
    if (method === "fused") near((h.lexical && h.lexical.rank <= 20 ? 1 / (60 + h.lexical.rank) : 0) + (h.semantic ? 1 / (60 + h.semantic.rank) : 0), h.score, q);
  }
});
test("typos are repaired and known words are left alone", () => {
  const x = build(CORPUS, 3), m = fitLsa(liveDocs(x));
  assert.equal(search(x, m, "databse conection pol", { ...full, method: "bm25" }).hits[0].doc.id.slice(0, 7), "db-pool");
  assert.ok(understand(x.shards, "database").every((c) => !c.why));
  assert.match(understand(x.shards, "databse")[0].why!, /1 edit/);
});
test("suggestions complete the last word, prefer words seen together, and forgive one typo", () => {
  const x = build(CORPUS, 3, 24);
  assert.ok(suggest(x, "connection po").some((s) => s.text === "connection pool"));
  assert.ok(suggest(x, "databs").some((s) => s.text === "database" && s.fixed));
  for (const s of suggest(x, "re")) assert.ok(s.text.startsWith("re"));
  assert.deepEqual(suggest(x, ""), []);
});
test("highlighting never changes the text", () => { const c = understand(build(CORPUS, 1).shards, "databases \"connection pool\""); for (const d of CORPUS) assert.equal(highlight(d.body, c).map((p) => p.text).join(""), d.body); });
test("a missing shard gives partial results and says so", () => {
  const x = build(CORPUS, 3), r = search(x, fitLsa(liveDocs(x)), "database", { ...full, down: [1] });
  assert.ok(r.perShard[1].down && r.hits.length > 0 && r.hits.every((h) => h.shard !== 1));
});
test("the graph finds almost every true neighbour while comparing far fewer", () => {
  const r = random(3), centres = Array.from({ length: 20 }, () => Array.from({ length: 16 }, () => r() - 0.5)), vecs = Array.from({ length: 1000 }, (_, i) => { const v = centres[i % 20].map((c) => c + (r() - 0.5) * 0.5), n = Math.sqrt(dot(v, v)); return v.map((a) => a / n); });
  const g = buildHnsw(vecs), wide = measureRecall(vecs, g, 10, 60), slim = measureRecall(vecs, g, 10, 10);
  console.log("1000 vectors, ef 60:", wide, "ef 10:", slim);
  assert.ok(wide.recall > 0.9 && wide.compared < 400 && slim.recall < wide.recall);
  assert.equal(exact(vecs, vecs[5], 1)[0].at, 5);
});
test("rank fusion and grading match hand calculations", () => {
  assert.deepEqual(fuse([[{ id: "a" }, { id: "b" }], [{ id: "b" }]]).map((h) => h.id), ["b", "a"]);
  near(fuse([[{ id: "a" }], [{ id: "a" }]])[0].score, 2 / 61);
  const s = grade(["x", "a", "b"], { a: 3, b: 1 });
  near(s.ndcg, (7 / Math.log2(3) + 1 / 2) / (7 + 1 / Math.log2(3))); near(s.precision, 2 / 5); near(s.recall, 1);
});
test("measured quality on the labelled queries", () => {
  const x = build(CORPUS, 3, 24), m = fitLsa(liveDocs(x));
  for (const method of ["bm25", "vector", "fused"] as const) for (const stats of ["global", "local"] as const) {
    const e = evaluate(x, m, { method, stats, ef: 40 });
    console.log(method, stats, Object.values(e.mean).map((v) => v.toFixed(3)).join(" "), ["exact words", "loose words", "misspelt", "phrase"].map((k) => { const r = e.rows.filter((q) => q.judged.kind === k); return `${k} ${(r.reduce((n, q) => n + q.scores.ndcg, 0) / r.length).toFixed(2)}`; }).join(", "));
    if (method === "bm25" && stats === "global") assert.ok(e.mean.ndcg > 0.7);
  }
  console.log([5, 10, 20, 40].map((ef) => [ef, measureRecall(m.docs, m.graph, 5, ef)]));
});
test("the excerpt on the page is the real code", () => assert.ok(readFileSync(new URL("./engine.ts", import.meta.url), "utf8").replaceAll("\r", "").includes(meta.excerpt)));

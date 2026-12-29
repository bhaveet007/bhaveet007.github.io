import type { Doc } from "./corpus.ts";
import { hash } from "./store.ts";
import { analyse } from "./text.ts";

export const dot = (a: readonly number[], b: readonly number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const unit = (a: number[]) => { const n = Math.sqrt(dot(a, a)); return n > 1e-12 ? a.map((v) => v / n) : a.map(() => 0); };
export const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Latent semantic analysis: TF-IDF counts squeezed into a few directions by a truncated SVD.
 *  Words that keep the same company end up close together. This is counting and algebra, not a neural model. */
export type Lsa = { ids: string[]; docs: number[][]; terms: Map<string, { idf: number; dir: number[] }>; graph: Hnsw };
export function fitLsa(docs: readonly Doc[], dims = 32, rounds = 40): Lsa {
  const n = docs.length, k = Math.min(dims, n), counts = docs.map((d) => { const m = new Map<string, number>(); for (const t of analyse(`${d.title} ${d.title} ${d.body}`)) m.set(t.term, (m.get(t.term) ?? 0) + 1); return m; });
  const df = new Map<string, number>();
  for (const c of counts) for (const t of c.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => Math.log((1 + n) / (1 + df.get(t)!)) + 1;
  const rows = counts.map((c) => { const r = [...c].map(([t, f]) => [t, (1 + Math.log(f)) * idf(t)] as const), len = Math.hypot(...r.map((x) => x[1])) || 1; return new Map(r.map(([t, w]) => [t, w / len])); });
  // Working with the document-by-document matrix keeps the problem at n x n instead of n x vocabulary.
  const gram = rows.map((a) => rows.map((b) => { let s = 0; for (const [t, w] of a) s += w * (b.get(t) ?? 0); return s; }));
  const rnd = random(7);
  let q = Array.from({ length: k }, () => Array.from({ length: n }, () => rnd() - 0.5));
  for (let r = 0; r < rounds; r++) {
    const next: number[][] = [];
    for (const v of q) { let w = gram.map((g) => dot(g, v)); for (let twice = 0; twice < 2; twice++) for (const u of next) { const c = dot(w, u); w = w.map((x, i) => x - c * u[i]); } next.push(unit(w)); }
    q = next;
  }
  const size = q.map((v) => Math.sqrt(Math.max(1e-9, dot(v, gram.map((g) => dot(g, v))))));
  const terms = new Map([...df.keys()].map((t) => [t, { idf: idf(t), dir: q.map((v, j) => { let s = 0; for (let i = 0; i < n; i++) s += (rows[i].get(t) ?? 0) * v[i]; return s / size[j]; }) }]));
  const vecs = rows.map((_, i) => unit(q.map((v, j) => v[i] * size[j])));
  return { ids: docs.map((d) => d.id), docs: vecs, terms, graph: buildHnsw(vecs) };
}
/** The query as a point, plus each word's share of it. The shares let a similarity be split exactly by word. */
export function project(m: Lsa, words: { term: string; weight: number }[]): { vec: number[]; shares: { term: string; vec: number[] }[] } {
  const raw = words.flatMap(({ term, weight }) => { const t = m.terms.get(term); return t ? [{ term, vec: t.dir.map((v) => v * t.idf * weight) }] : []; });
  const sum = raw.reduce((a, r) => a.map((v, i) => v + r.vec[i]), Array<number>(m.docs[0]?.length ?? 0).fill(0)), len = Math.sqrt(dot(sum, sum)) || 1;
  return { vec: sum.map((v) => v / len), shares: raw.map((r) => ({ term: r.term, vec: r.vec.map((v) => v / len) })) };
}

export type Near = { at: number; sim: number };
const closer = (a: Near, b: Near) => b.sim - a.sim || a.at - b.at;
export const exact = (vecs: readonly number[][], q: number[], k: number): Near[] => vecs.map((v, at) => ({ at, sim: dot(v, q) })).sort(closer).slice(0, k);

/** Hierarchical navigable small world graph. links[level][node] lists the neighbours of a node on that level. */
export type Hnsw = { links: number[][][]; entry: number; top: number };
const M = 4;
function scan(vecs: readonly number[][], links: number[][], q: number[], from: number[], ef: number, seen: Set<number>, path?: number[]): Near[] {
  const start = from.map((at) => ({ at, sim: dot(vecs[at], q) })), open = [...start];
  let best = [...start].sort(closer);
  for (const s of start) { if (!seen.has(s.at)) path?.push(s.at); seen.add(s.at); }
  while (open.length) {
    open.sort(closer);
    const c = open.shift()!;
    if (best.length >= ef && c.sim < best[best.length - 1].sim) break;
    for (const at of links[c.at] ?? []) {
      if (seen.has(at)) continue;
      seen.add(at); path?.push(at);
      const near = { at, sim: dot(vecs[at], q) };
      if (best.length < ef || near.sim > best[best.length - 1].sim) { open.push(near); best = [...best, near].sort(closer).slice(0, ef); }
    }
  }
  return best;
}
/** Keeps a neighbour only when it is nearer to the node than to one already kept. That leaves links in several directions. */
function choose(vecs: readonly number[][], list: Near[], max: number): number[] {
  const kept: Near[] = [];
  for (const c of [...list].sort(closer)) if (kept.length < max && kept.every((k) => dot(vecs[k.at], vecs[c.at]) < c.sim)) kept.push(c);
  for (const c of [...list].sort(closer)) if (kept.length < max && !kept.includes(c)) kept.push(c);
  return kept.map((k) => k.at);
}
export function buildHnsw(vecs: readonly number[][], build = 40): Hnsw {
  const g: Hnsw = { links: [[]], entry: 0, top: 0 };
  vecs.forEach((v, at) => {
    const level = Math.min(5, Math.floor(-Math.log((hash(`node ${at}`) + 1) / 4294967297) / Math.log(M)));
    for (let l = 0; l <= level; l++) (g.links[l] ??= [])[at] = [];
    if (!at) { g.top = level; return; }
    let from = [g.entry];
    for (let l = g.top; l >= 0; l--) {
      const found = scan(vecs, g.links[l], v, from, l > level ? 1 : build, new Set());
      if (l <= level) {
        const max = l ? M : M * 2;
        g.links[l][at] = choose(vecs, found, max);
        for (const o of g.links[l][at]) { const all = [...g.links[l][o], at]; g.links[l][o] = all.length > max ? choose(vecs, all.map((x) => ({ at: x, sim: dot(vecs[o], vecs[x]) })), max) : all; }
      }
      from = found.map((f) => f.at);
    }
    if (level > g.top) { g.top = level; g.entry = at; }
  });
  return g;
}
/** Greedy on the upper levels, then a wider search on the lowest. `path` holds each node compared, in order. */
export function searchHnsw(vecs: readonly number[][], g: Hnsw, q: number[], k: number, ef: number): { hits: Near[]; path: number[] } {
  if (!vecs.length) return { hits: [], path: [] };
  const path: number[] = [];
  let from = [g.entry];
  for (let l = g.top; l > 0; l--) from = [scan(vecs, g.links[l], q, from, 1, new Set(), path)[0].at];
  const hits = scan(vecs, g.links[0], q, from, Math.max(ef, k), new Set(), path).slice(0, k);
  return { hits, path: [...new Set(path)] };
}
/** Share of the true nearest neighbours that the graph search also finds, using every document as a query. */
export function measureRecall(vecs: readonly number[][], g: Hnsw, k: number, ef: number) {
  let found = 0, compared = 0, wanted = 0;
  for (const v of vecs) { const truth = new Set(exact(vecs, v, k).map((n) => n.at)), got = searchHnsw(vecs, g, v, k, ef); found += got.hits.filter((h) => truth.has(h.at)).length; wanted += truth.size; compared += got.path.length; }
  return { recall: wanted ? found / wanted : 1, compared: vecs.length ? compared / vecs.length : 0 };
}

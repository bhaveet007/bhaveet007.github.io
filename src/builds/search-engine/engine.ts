import { JUDGED, type Judged } from "./queries.ts";
import type { Doc } from "./corpus.ts";
import { liveDocs, weightOf, type Index, type Segment, type Shard } from "./store.ts";
import { analyse, editsAllowed, fuzzy, stem, wordsUnder } from "./text.ts";
import { dot, project, searchHnsw, type Lsa } from "./vector.ts";

export type Method = "bm25" | "vector" | "fused";
export type Options = { method: Method; stats: "global" | "local"; ef: number; top: number; down?: number[] };
/** `typed` is what the visitor wrote, `term` what the index matched. They differ after a typo or a prefix match. */
export type Clause = { typed: string; term: string; weight: number; phrase?: { term: string; at: number }[]; why?: string };
export type Part = { typed: string; term: string; tf: number; df: number; idf: number; saturation: number; score: number };
export type Lexical = { id: string; score: number; parts: Part[] };
export type Semantic = { id: string; score: number; parts: { term: string; score: number }[] };
export type Hit = { doc: Doc; shard: number; score: number; lexical?: { rank: number; hit: Lexical }; semantic?: { rank: number; hit: Semantic } };
export type Stats = { docs: number; avg: number; df: Map<string, number> };
export type Result = { hits: Hit[]; clauses: Clause[]; perShard: { shard: number; matched: number; read: number; down: boolean }[]; path: string[]; point: number[] };

export const K1 = 1.2, B = 0.75, RRF_K = 60, POOL = 20;

const alive = (x: Index, down: number[] = []) => x.shards.flatMap((s, i) => (down.includes(i) ? [] : [{ s, i }]));
const dfOf = (shards: readonly Shard[], term: string) => shards.reduce((n, s) => n + s.segments.reduce((m, g) => m + (g.postings.get(term)?.length ?? 0), 0), 0);

/** Words the index knows are used as they are. Unknown words become the nearest known ones, at a lower weight. */
export function understand(shards: readonly Shard[], query: string): Clause[] {
  const out: Clause[] = [];
  const rest = query.replace(/"([^"]*)"/g, (_, text: string) => {
    const t = analyse(text);
    if (t.length) out.push({ typed: `"${text.trim()}"`, term: `"${text.trim().toLowerCase()}"`, weight: 1, phrase: t.map((k) => ({ term: k.term, at: k.pos - t[0].pos })) });
    return " ";
  });
  for (const { term, word } of analyse(rest)) {
    if (out.some((c) => c.term === term)) continue;
    if (dfOf(shards, term)) { out.push({ typed: word, term, weight: 1 }); continue; }
    const segments = shards.flatMap((s) => s.segments), near = new Map<string, number>();
    for (const g of segments) for (const [w, d] of fuzzy(g.terms, term, editsAllowed(term))) near.set(w, d);
    const best = Math.min(...near.values()), byDf = (a: string, b: string) => dfOf(shards, b) - dfOf(shards, a) || (a < b ? -1 : 1);
    const typos = [...near].filter(([, d]) => d === best).map(([w]) => w).sort(byDf).slice(0, 3);
    for (const w of typos) out.push({ typed: word, term: w, weight: 0.8 ** best, why: `${best} ${best === 1 ? "edit" : "edits"} away` });
    if (typos.length || word.length < 3) continue;
    const longer = new Set(segments.flatMap((g) => { let n = g.terms; for (const c of word) { const next = n.next.get(c); if (!next) return []; n = next; } return [...wordsUnder(n)]; }));
    for (const w of [...longer].sort(byDf).slice(0, 3)) out.push({ typed: word, term: w, weight: 0.6, why: "starts the same" });
  }
  return out;
}
/** Where a phrase starts in a document: positions that hold every word at the right distance. */
export function phraseAt(g: Segment, doc: number, phrase: { term: string; at: number }[]): number[] {
  const lists = phrase.map((p) => new Set(g.postings.get(p.term)?.find((x) => x.doc === doc)?.pos.map((v) => v - p.at)));
  return [...lists[0]].filter((p) => lists.every((l) => l.has(p)));
}
/** Dead documents still count until a merge drops them, as in other segment-based engines. */
export function gather(shards: readonly Shard[], clauses: Clause[]): Stats {
  let docs = 0, length = 0;
  for (const s of shards) for (const g of s.segments) { docs += g.docs.length; length += g.lens.reduce((a, b) => a + b, 0); }
  const terms = new Set(clauses.flatMap((c) => (c.phrase ? c.phrase.map((p) => p.term) : [c.term])));
  return { docs, avg: length / docs || 1, df: new Map([...terms].map((t) => [t, dfOf(shards, t)])) };
}
export const idf = (docs: number, df: number) => Math.log(1 + (docs - df + 0.5) / (df + 0.5));
export const saturate = (tf: number, length: number, avg: number) => (tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * length) / avg));

/** One shard's BM25 answer. Phrases must match; other words add to the score. */
export function searchShard(shard: Shard, clauses: Clause[], stats: Stats): { hits: Lexical[]; read: number; allowed: Set<string> } {
  const hits: Lexical[] = [], allowed = new Set<string>(), phrases = clauses.filter((c) => c.phrase);
  let read = 0;
  for (const g of shard.segments) {
    const found = new Map<number, Part[]>();
    const add = (doc: number, c: Clause, tf: number, df: number, rarity: number) => {
      const saturation = saturate(tf, g.lens[doc], stats.avg), part = { typed: c.typed, term: c.term, tf, df, idf: rarity, saturation, score: c.weight * rarity * saturation };
      const parts = found.get(doc) ?? [], same = parts.findIndex((p) => p.typed === c.typed);
      // Several guesses for one typed word must not add up, so only the best counts.
      if (same < 0) parts.push(part); else if (parts[same].score < part.score) parts[same] = part;
      found.set(doc, parts);
    };
    for (const c of clauses) {
      if (c.phrase) {
        const list = g.postings.get(c.phrase[0].term) ?? [], rarity = c.phrase.reduce((n, p) => n + idf(stats.docs, stats.df.get(p.term) ?? 0), 0);
        read += list.length;
        for (const p of list) if (!g.dead.has(p.doc)) { const at = phraseAt(g, p.doc, c.phrase); if (at.length) add(p.doc, c, weightOf(at), Math.min(...c.phrase.map((x) => stats.df.get(x.term) ?? 0)), rarity); }
      } else {
        const list = g.postings.get(c.term) ?? [], df = stats.df.get(c.term) ?? 0;
        read += list.length;
        for (const p of list) if (!g.dead.has(p.doc)) add(p.doc, c, weightOf(p.pos), df, idf(stats.docs, df));
      }
    }
    for (const [doc, parts] of found) if (phrases.every((c) => parts.some((p) => p.typed === c.typed))) hits.push({ id: g.docs[doc].id, score: parts.reduce((n, p) => n + p.score, 0), parts });
    g.docs.forEach((d, i) => { if (!g.dead.has(i) && phrases.every((c) => found.get(i)?.some((p) => p.typed === c.typed))) allowed.add(d.id); });
  }
  return { hits, read, allowed };
}
const byScore = (a: { score: number; id: string }, b: { score: number; id: string }) => b.score - a.score || (a.id < b.id ? -1 : 1);
export const fuse = (lists: { id: string }[][]) => {
  const total = new Map<string, number>();
  for (const l of lists) l.forEach((h, i) => total.set(h.id, (total.get(h.id) ?? 0) + 1 / (RRF_K + i + 1)));
  return [...total].map(([id, score]) => ({ id, score })).sort(byScore);
};

/** Scatter to every shard that is up, gather the best of each, then rank by the chosen method. */
export function search(x: Index, m: Lsa, query: string, o: Options): Result {
  const up = alive(x, o.down), shards = up.map((u) => u.s), clauses = understand(shards, query), whole = gather(shards, clauses);
  const answers = up.map(({ s, i }) => ({ shard: i, ...searchShard(s, clauses, o.stats === "global" ? whole : gather([s], clauses)) }));
  const lexical = answers.flatMap((a) => [...a.hits].sort(byScore).slice(0, Math.max(o.top, POOL))).sort(byScore);
  const allowed = new Set(answers.flatMap((a) => [...a.allowed]));
  const words = clauses.flatMap((c) => (c.phrase ? c.phrase.map((p) => ({ term: p.term, weight: 1 })) : [{ term: c.term, weight: c.weight / clauses.filter((d) => d.typed === c.typed).length }]));
  const q = project(m, words), known = q.shares.length > 0, near = known ? searchHnsw(m.docs, m.graph, q.vec, Math.min(POOL, o.ef), o.ef) : { hits: [], path: [] };
  const semantic: Semantic[] = near.hits.filter((h) => h.sim > 0.05 && allowed.has(m.ids[h.at])).map((h) => ({ id: m.ids[h.at], score: h.sim, parts: q.shares.map((s) => ({ term: s.term, score: dot(s.vec, m.docs[h.at]) })) }));
  const ranked = o.method === "bm25" ? lexical : o.method === "vector" ? semantic : fuse([lexical.slice(0, POOL), semantic]);
  const where = new Map(up.flatMap(({ s, i }) => s.segments.flatMap((g) => g.docs.flatMap((doc, n) => (g.dead.has(n) ? [] : [[doc.id, { doc, shard: i }] as const])))));
  const place = <T extends { id: string }>(l: T[], id: string) => { const at = l.findIndex((h) => h.id === id); return at < 0 ? undefined : { rank: at + 1, hit: l[at] }; };
  const hits = ranked.slice(0, o.top).map((r): Hit => ({ ...where.get(r.id)!, score: r.score, lexical: place(lexical, r.id), semantic: place(semantic, r.id) }));
  return { hits, clauses, perShard: x.shards.map((_, i) => { const a = answers.find((n) => n.shard === i); return { shard: i, matched: a?.hits.length ?? 0, read: a?.read ?? 0, down: !a }; }), path: near.path.map((i) => m.ids[i]), point: q.vec };
}

/** Finishes the last word. Words that appear together with the earlier ones come first, then common words. */
export function suggest(x: Index, typed: string, limit = 6): { text: string; docs: number; fixed: boolean }[] {
  const at = typed.search(/[\p{L}\p{N}]+$/u);
  if (at < 0) return [];
  const last = typed.slice(at).toLowerCase(), earlier = analyse(typed.slice(0, at)).map((t) => t.term), segments = x.shards.flatMap((s) => s.segments);
  const collect = (edits: number) => {
    const score = new Map<string, { docs: number; together: number }>();
    for (const g of segments) for (const w of fuzzy(g.surface, last, edits, true).keys()) {
      const list = (g.words.get(w) ?? []).filter((d) => !g.dead.has(d)), now = score.get(w) ?? { docs: 0, together: 0 };
      now.docs += list.length;
      now.together += list.filter((d) => earlier.length && earlier.every((t) => g.postings.get(t)?.some((p) => p.doc === d))).length;
      if (now.docs) score.set(w, now);
    }
    score.delete(last);
    // Once some words are known to go with the earlier ones, the rest would only be noise.
    const paired = [...score.values()].some((s) => s.together);
    return [...score].filter(([, s]) => !paired || s.together).sort(([a, p], [b, q]) => q.together - p.together || q.docs - p.docs || (a < b ? -1 : 1));
  };
  const straight = collect(0), list = straight.length || last.length < 4 ? straight : collect(1);
  return list.slice(0, limit).map(([w, s]) => ({ text: typed.slice(0, at) + w, docs: s.together || s.docs, fixed: list !== straight }));
}
/** Splits a text into plain and matched pieces, so the page can mark matches without building HTML. */
export function highlight(text: string, clauses: Clause[]): { text: string; term?: string }[] {
  const terms = new Map(clauses.flatMap((c) => (c.phrase ? c.phrase.map((p) => [p.term, c.typed] as const) : [[c.term, c.typed] as const]))), out: { text: string; term?: string }[] = [];
  let from = 0;
  for (const t of analyse(text)) { const term = terms.get(t.term) ?? terms.get(stem(t.word)); if (!term) continue; if (t.start > from) out.push({ text: text.slice(from, t.start) }); out.push({ text: text.slice(t.start, t.end), term }); from = t.end; }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

export type Scores = { precision: number; recall: number; ndcg: number };
/** Precision over the first 5, recall and NDCG over the first 10. Any label above 0 counts as relevant. */
export function grade(ranked: string[], labels: Record<string, number>): Scores {
  const relevant = Object.values(labels).filter((g) => g > 0), gain = (g: number, i: number) => (2 ** g - 1) / Math.log2(i + 2), top = ranked.slice(0, 10);
  const ideal = [...relevant].sort((a, b) => b - a).slice(0, 10).reduce((n, g, i) => n + gain(g, i), 0);
  return { precision: ranked.slice(0, 5).filter((id) => labels[id] > 0).length / 5, recall: relevant.length ? top.filter((id) => labels[id] > 0).length / relevant.length : 1, ndcg: ideal ? top.reduce((n, id, i) => n + gain(labels[id] ?? 0, i), 0) / ideal : 1 };
}
export function evaluate(x: Index, m: Lsa, o: Omit<Options, "top">): { rows: { judged: Judged; scores: Scores }[]; mean: Scores } {
  const live = new Set(liveDocs(x).map((d) => d.id));
  const rows = JUDGED.flatMap((judged) => { const labels = Object.fromEntries(Object.entries(judged.labels).filter(([id]) => live.has(id))); return Object.keys(labels).length ? [{ judged, scores: grade(search(x, m, judged.query, { ...o, top: 10 }).hits.map((h) => h.doc.id), labels) }] : []; });
  const mean = (k: keyof Scores) => rows.reduce((n, r) => n + r.scores[k], 0) / (rows.length || 1);
  return { rows, mean: { precision: mean("precision"), recall: mean("recall"), ndcg: mean("ndcg") } };
}

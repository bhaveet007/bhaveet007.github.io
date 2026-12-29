import type { BuildMeta } from "../types";

export default {
  slug: "search-engine", name: "Search that explains its ranking", rail: "data",
  problem: "People type misspelt or loosely worded searches, and when a result ranks in an odd place nobody can say why.",
  summary: "A small search engine written from scratch: an inverted index in segments, BM25, spelling repair, word-count vectors and rank fusion. Each score is broken down into the words that produced it, and each ranking method is measured on the same hand-labelled searches.",
  tryThis: [
    "Open \"Why this rank\" on a result, then switch between BM25, vectors and fused and watch the reason change.",
    "Edit or delete a result. It stays in the old index until the refresh, then the old copy is marked dead until a merge drops it.",
    "Take a shard down and see the results marked as incomplete.",
    "Open Quality and pick the worst search to see where the engine still fails.",
  ],
  decisions: [
    ["Segments are never rewritten", "New text goes into a new segment and deletes only mark old copies. Searches can read while writes happen. The price is a merge later to win the space back."],
    ["Unknown words only", "Spelling repair runs only for words the index has never seen, and a guess counts for less than an exact match. A correct search is never changed."],
    ["Two rounds between shards", "Shards first report how common each word is, then score with the totals. That costs one extra round and makes the ranking match a single index exactly."],
    ["Ranks are fused, not scores", "A BM25 score and a cosine have different scales. Reciprocal rank fusion uses only positions, so there is nothing to tune by hand."],
    ["Quality is shown even when it is flat", "On this small set, fusing scores about the same as BM25. The labels were written before the results were seen, and the scores are shown as measured."],
  ],
  limits: [
    "The corpus is 71 invented notes held in memory. Nothing is written to disk and there is no write-ahead log.",
    "Vectors come from TF-IDF and a truncated SVD. They know which words appear together, not what words mean.",
    "The vector model is fitted again at each refresh and is not sharded. A large index could not afford that.",
    "Shards share one page. A shard that is down is simulated by leaving it out.",
    "The relevance labels come from one person and 24 searches, so small differences between methods mean little.",
  ],
  topics: ["Inverted indexes", "Tokenisation and analyzers", "Ranking and relevance", "BM25 concepts", "TF-IDF", "Distributed indexing", "Index refresh and segment merging", "Autocomplete", "Prefix and fuzzy search", "Shard routing", "Vector retrieval and hybrid search", "Evaluation: precision, recall, NDCG, latency", "Query understanding and spell correction", "Reciprocal rank fusion", "Scatter-gather", "Edit distance", "Tries and prefix search"],
  excerpt: `/** Where a phrase starts in a document: positions that hold every word at the right distance. */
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
export const saturate = (tf: number, length: number, avg: number) => (tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * length) / avg));`,
} satisfies BuildMeta;

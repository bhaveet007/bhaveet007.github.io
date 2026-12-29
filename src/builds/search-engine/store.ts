import type { Doc } from "./corpus.ts";
import { analyse, buildTrie, type Trie } from "./text.ts";

/** Body positions start here, so a phrase can never run from the title into the body. */
export const BODY = 1000;
export type Posting = { doc: number; pos: number[] };
/** Everything except `dead` is written once. A delete makes a new segment object that shares the same postings. */
export type Segment = {
  readonly id: number; readonly docs: readonly Doc[]; readonly lens: readonly number[];
  readonly postings: ReadonlyMap<string, readonly Posting[]>; readonly words: ReadonlyMap<string, readonly number[]>;
  readonly terms: Trie; readonly surface: Trie; readonly dead: ReadonlySet<number>;
};
export type Shard = { readonly segments: readonly Segment[]; readonly buffer: readonly Doc[]; readonly deletes: readonly string[] };
export type Index = { readonly shards: readonly Shard[]; readonly nextId: number; readonly log: readonly string[] };
export const MAX_SEGMENTS = 3;

export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };
export const shardOf = (id: string, shards: number) => hash(id) % shards;
/** A title word counts three times: once for itself and twice as a boost. */
export const weightOf = (pos: readonly number[]) => pos.reduce((n, p) => n + (p < BODY ? 3 : 1), 0);

const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
const seal = (id: number, docs: Doc[], lens: number[], postings: Map<string, Posting[]>, words: Map<string, number[]>): Segment => {
  const sorted = new Map([...postings].sort(([a], [b]) => (a < b ? -1 : 1)));
  return { id, docs, lens, postings: sorted, words, terms: buildTrie(sorted.keys()), surface: buildTrie(words.keys()), dead: new Set() };
};
function writeSegment(id: number, docs: readonly Doc[]): Segment {
  const postings = new Map<string, Posting[]>(), words = new Map<string, number[]>(), lens: number[] = [];
  docs.forEach((d, doc) => {
    const seen = new Map<string, number[]>(), forms = new Set<string>();
    for (const t of [...analyse(d.title), ...analyse(d.body, BODY)]) { push(seen, t.term, t.pos); forms.add(t.word); }
    for (const [term, pos] of seen) push(postings, term, { doc, pos });
    for (const w of forms) push(words, w, doc);
    lens.push([...seen.values()].reduce((n, p) => n + weightOf(p), 0));
  });
  return seal(id, [...docs], lens, postings, words);
}
export const createIndex = (shards: number): Index => ({ shards: Array.from({ length: shards }, () => ({ segments: [], buffer: [], deletes: [] })), nextId: 1, log: [] });
const note = (x: Index, shards: Shard[], line: string, nextId = x.nextId): Index => ({ shards, nextId, log: [line, ...x.log].slice(0, 40) });
const change = (x: Index, id: string, f: (s: Shard) => Shard) => { const at = shardOf(id, x.shards.length); return x.shards.map((s, i) => (i === at ? f(s) : s)); };

/** Adds or replaces a document. It waits in the buffer: searches do not see it until the next refresh. */
export const put = (x: Index, d: Doc) => note(x, change(x, d.id, (s) => ({ ...s, buffer: [...s.buffer.filter((b) => b.id !== d.id), d], deletes: [...new Set([...s.deletes, d.id])] })), `"${d.title}" is in the buffer of shard ${shardOf(d.id, x.shards.length) + 1}. Not searchable yet.`);
export const remove = (x: Index, id: string) => note(x, change(x, id, (s) => ({ ...s, buffer: s.buffer.filter((b) => b.id !== id), deletes: [...new Set([...s.deletes, id])] })), `Delete of ${id} is waiting for a refresh.`);
export const pending = (x: Index) => x.shards.reduce((n, s) => n + s.buffer.length + s.deletes.length, 0);

/** Marks old copies as dead and turns each buffer into a new segment. Existing segments are not rewritten. */
export function refresh(x: Index): Index {
  let nextId = x.nextId, added = 0, marked = 0;
  const shards = x.shards.map((s): Shard => {
    if (!s.buffer.length && !s.deletes.length) return s;
    const gone = new Set(s.deletes);
    const segments = s.segments.map((g) => {
      const hit = g.docs.flatMap((d, i) => (gone.has(d.id) && !g.dead.has(i) ? [i] : []));
      marked += hit.length;
      return hit.length ? { ...g, dead: new Set([...g.dead, ...hit]) } : g;
    });
    if (s.buffer.length) { segments.push(writeSegment(nextId++, s.buffer)); added += s.buffer.length; }
    return { segments, buffer: [], deletes: [] };
  });
  return nextId === x.nextId && !marked && !pending(x) ? x : note(x, shards, `Refresh: ${added} searchable, ${marked} old ${marked === 1 ? "copy" : "copies"} marked dead.`, nextId);
}

/** Joins posting lists term by term. Dead documents are left out and the rest are renumbered. No text is analysed again. */
export function mergeSegments(id: number, from: readonly Segment[]): Segment {
  const docs: Doc[] = [], lens: number[] = [], postings = new Map<string, Posting[]>(), words = new Map<string, number[]>();
  for (const g of from) {
    const moved = g.docs.map((d, i) => { if (g.dead.has(i)) return -1; lens.push(g.lens[i]); return docs.push(d) - 1; });
    for (const [term, list] of g.postings) for (const p of list) if (moved[p.doc] >= 0) push(postings, term, { doc: moved[p.doc], pos: p.pos });
    for (const [word, list] of g.words) for (const d of list) if (moved[d] >= 0) push(words, word, moved[d]);
  }
  return seal(id, docs, lens, postings, words);
}
const deadShare = (g: Segment) => g.dead.size / g.docs.length;
/** The next merge the policy wants: the smallest segments when a shard has too many, or one that is mostly dead. */
export function mergePlan(x: Index): { shard: number; ids: number[] } | null {
  for (const [shard, s] of x.shards.entries()) {
    if (s.segments.length > MAX_SEGMENTS) return { shard, ids: [...s.segments].sort((a, b) => a.docs.length - b.docs.length || a.id - b.id).slice(0, s.segments.length - MAX_SEGMENTS + 1).map((g) => g.id) };
    const worn = s.segments.find((g) => deadShare(g) >= 0.3);
    if (worn) return { shard, ids: [worn.id] };
  }
  return null;
}
export function merge(x: Index, plan = mergePlan(x)): Index {
  if (!plan) return x;
  const s = x.shards[plan.shard], from = s.segments.filter((g) => plan.ids.includes(g.id));
  if (!from.length) return x;
  const made = mergeSegments(x.nextId, from), dropped = from.reduce((n, g) => n + g.dead.size, 0);
  const segments = [...s.segments.filter((g) => !plan.ids.includes(g.id)), ...(made.docs.length ? [made] : [])];
  return note(x, x.shards.map((o, i) => (i === plan.shard ? { ...s, segments } : o)), `Merge on shard ${plan.shard + 1}: ${from.map((g) => `S${g.id}`).join(" + ")} became S${x.nextId}, ${dropped} dead dropped.`, x.nextId + 1);
}
export const mergeAll = (x: Index): Index => x.shards.reduce((y, s, shard) => (s.segments.length > 1 || s.segments.some((g) => g.dead.size) ? merge(y, { shard, ids: s.segments.map((g) => g.id) }) : y), x);
export const liveDocs = (x: Index): Doc[] => x.shards.flatMap((s) => s.segments.flatMap((g) => g.docs.filter((_, i) => !g.dead.has(i))));
export function build(docs: readonly Doc[], shards: number, batch = docs.length): Index {
  let x = createIndex(shards);
  for (let i = 0; i < docs.length; i += batch) { for (const d of docs.slice(i, i + batch)) x = put(x, d); x = refresh(x); }
  return { ...x, log: [`Built from ${docs.length} documents in batches of ${batch}.`] };
}

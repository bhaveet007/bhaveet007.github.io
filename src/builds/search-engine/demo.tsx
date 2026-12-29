"use client";
import { Pencil, RotateCcw, Search, Trash2 } from "lucide-react";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { Choice, Note, Slider, Stat, useClock } from "@/components/ui";
import { CORPUS } from "./corpus.ts";
import { evaluate, highlight, RRF_K, search, suggest, type Clause, type Hit, type Method, type Result, type Scores } from "./engine.ts";
import { build, liveDocs, merge, mergeAll, mergePlan, pending, put, refresh, remove, type Index } from "./store.ts";
import { buildHnsw, dot, fitLsa, measureRecall, random, type Lsa } from "./vector.ts";

const SHARDS = 3, start = () => build(CORPUS, SHARDS, 24);
const TONES = ["accent", "traffic", "money", "ai", "accent2", "warn"].map((c) => `var(--color-${c})`);
const METHODS: { id: Method; label: string }[] = [{ id: "bm25", label: "BM25" }, { id: "vector", label: "Vectors" }, { id: "fused", label: "Fused" }];
const SAMPLES = ["databse conection exausted", "customers charged twice", "\"dead letter queue\"", "two leaders at once", "expired key"];
const pct = (n: number) => `${Math.round(n * 100)}%`;
const names = (c: Clause[]) => [...new Set(c.map((x) => x.typed))];
type Tab = "index" | "quality" | "map";

export default function Demo() {
  const [x, setX] = useState(start), [query, setQuery] = useState(SAMPLES[0]), [method, setMethod] = useState<Method>("fused"), [stats, setStats] = useState<"global" | "local">("global");
  const [ef, setEf] = useState(20), [down, setDown] = useState<number[]>([]), [tab, setTab] = useState<Tab>("index"), [open, setOpen] = useState(""), [auto, setAuto] = useState(true);
  const [draft, setDraft] = useState({ id: "", title: "", body: "" });
  // The buffer is not searchable, so only a change to the segments needs new vectors.
  const shape = x.shards.map((s) => s.segments.map((g) => `${g.id}:${g.dead.size}`).join()).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const seen = useMemo(() => ({ x, m: fitLsa(liveDocs(x)) }), [shape]);
  const r = useMemo(() => search(seen.x, seen.m, query, { method, stats, ef, down, top: 6 }), [seen, query, method, stats, ef, down]);
  const settings = useMemo(() => ({ seen, stats, ef }), [seen, stats, ef]), graded = useDeferredValue(settings);
  const quality = useMemo(() => METHODS.map((k) => ({ ...k, ...evaluate(graded.seen.x, graded.seen.m, { method: k.id, stats: graded.stats, ef: graded.ef }) })), [graded]);
  const ref = useClock<HTMLDivElement>(auto && (pending(x) > 0 || !!mergePlan(x)), 3500, () => setX((v) => (pending(v) ? refresh(v) : merge(v))));
  const typed = names(r.clauses), tone = (t: string) => TONES[Math.max(0, typed.indexOf(t)) % TONES.length];
  const save = () => { const slug = draft.id || `note-${x.nextId}-${pending(x)}`; setX(put(x, { ...draft, id: slug })); setDraft({ id: "", title: "", body: "" }); };
  const fixes = r.clauses.filter((c) => c.why);
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <SearchBox x={seen.x} value={query} onChange={(q) => { setQuery(q); setOpen(""); }} />
      <div className="mt-3 flex flex-wrap gap-2" aria-label="Sample searches" role="group">{SAMPLES.map((s) => <button key={s} type="button" className="rounded-md border border-line px-2.5 py-1.5 text-[13px] text-soft hover:border-accent" onClick={() => { setQuery(s); setOpen(""); }}>{s}</button>)}</div>
      <div className="mt-5 grid grid-cols-3 gap-2" role="group" aria-label="Ranking method">{quality.map((q) => (
        <button key={q.id} type="button" className="btn flex-col gap-0 px-2 py-2" aria-pressed={method === q.id} onClick={() => setMethod(q.id)}><span>{q.label}</span><span className="text-[12px] font-normal tabular-nums">NDCG {q.mean.ndcg.toFixed(2)}</span></button>))}</div>
      <div className="mt-4"><Note tone={fixes.length || down.length ? "border-warn" : "border-accent"}>
        {down.length > 0 && <>Shard {down.map((d) => d + 1).join(" and ")} did not answer, so these results are incomplete. </>}
        {fixes.length ? <>Not found as typed: {names(fixes).map((t, i) => <span key={t}>{i > 0 && ", "}{t} (matched the stem {fixes.filter((c) => c.typed === t).map((c) => c.term).join(" or ")}, {fixes.find((c) => c.typed === t)!.why})</span>)}. Guesses count for less.</> : r.clauses.length ? <>Every word is in the index. {r.perShard.reduce((n, s) => n + s.matched, 0)} documents matched by word, after reading {r.perShard.reduce((n, s) => n + s.read, 0)} postings.</> : "Type a word to search. Stop words such as \"the\" are ignored."}</Note></div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <section aria-label="Results" className="min-w-0"><ol className="space-y-3">{r.hits.map((h, i) => <Row key={h.doc.id} h={h} n={i + 1} r={r} method={method} tone={tone} open={open === h.doc.id || (!open && !i)} onOpen={() => setOpen(open === h.doc.id || (!open && !i) ? "none" : h.doc.id)} onEdit={() => { setDraft(h.doc); setTab("index"); }} onDelete={() => { setX(remove(x, h.doc.id)); setTab("index"); }} />)}</ol>
          {!r.hits.length && <p className="well text-soft">Nothing matched.</p>}</section>
        <section aria-label="Inside the engine" className="min-w-0">
          <Choice label="View" value={tab} options={[{ id: "index", label: "Index" }, { id: "quality", label: "Quality" }, { id: "map", label: "Vector map" }]} onChange={setTab} />
          <div className="mt-4">
            {tab === "index" && <IndexView x={x} r={r} down={down} tone={tone} onDown={(i) => setDown(down.includes(i) ? down.filter((d) => d !== i) : [...down, i])} />}
            {tab === "quality" && <Quality rows={quality} method={method} onPick={setQuery} />}
            {tab === "map" && <VectorMap m={seen.m} r={r} ef={ef} setEf={setEf} />}
          </div>
          {tab === "index" && <>
            <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" className="btn" disabled={!pending(x)} onClick={() => setX(refresh(x))}>Refresh now</button><button type="button" className="btn" onClick={() => setX(mergeAll(x))}>Merge all</button>
              <button type="button" className="btn" aria-label="Reset the index" onClick={() => { setX(start()); setDown([]); }}><RotateCcw size={16} aria-hidden /></button>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-accent" checked={auto} onChange={(e) => setAuto(e.target.checked)} />Refresh and merge by itself</label></div>
            <form className="well mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}><h3 className="font-medium">{draft.id ? `Edit ${draft.id}` : "Add a document"}</h3>
              <label className="block text-sm text-soft">Title<input required className="mt-1 block min-h-11 w-full rounded-md border border-line bg-panel px-3 text-ink" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
              <label className="block text-sm text-soft">Text<textarea required rows={3} className="mt-1 block w-full rounded-md border border-line bg-panel px-3 py-2 text-ink" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></label>
              <div className="flex flex-wrap gap-2"><button className="btn btn-main">Save to the buffer</button>{draft.id && <button type="button" className="btn" onClick={() => setDraft({ id: "", title: "", body: "" })}>Cancel</button>}</div></form>
            <ul role="log" aria-label="Index activity" className="mt-4 space-y-1 text-sm">{x.log.slice(0, 5).map((l, i) => <li key={x.log.length - i} className={i ? "text-soft" : ""}>{l}</li>)}</ul></>}
          <div className="mt-5 border-t border-line pt-4"><p className="label mb-2">Word rarity is counted</p><Choice label="Word rarity" value={stats} options={[{ id: "global", label: "Across all shards" }, { id: "local", label: "Inside each shard" }]} onChange={setStats} /></div>
        </section>
      </div>
      <p className="mt-6 text-sm text-soft">The whole engine runs in your browser over {CORPUS.length} invented notes. Shards are separate indexes in one page, not separate machines. The vectors come from word counts (TF-IDF and a truncated SVD), not from a neural model.</p>
    </div>
  );
}

function SearchBox({ x, value, onChange }: { x: Index; value: string; onChange: (v: string) => void }) {
  const id = useId(), [open, setOpen] = useState(false), [at, setAt] = useState(-1), list = useMemo(() => (open ? suggest(x, value) : []), [x, value, open]);
  const take = (text: string) => { onChange(text); setOpen(false); setAt(-1); };
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <Search size={18} aria-hidden className="absolute left-4 top-4 text-soft" />
      <input role="combobox" aria-label="Search the incident notes" aria-expanded={list.length > 0} aria-controls={id} aria-autocomplete="list" aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined} autoComplete="off" spellCheck={false}
        className="min-h-13 w-full rounded-lg border border-line bg-bg pl-11 pr-4 text-lg" value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); setAt(-1); }}
        onKeyDown={(e) => { if (e.key === "ArrowDown" && list.length) { e.preventDefault(); setAt((at + 1) % list.length); } else if (e.key === "ArrowUp" && list.length) { e.preventDefault(); setAt((at + list.length - (at < 0 ? 0 : 1)) % list.length); } else if (e.key === "Enter") { if (list[at]) take(list[at].text); else setOpen(false); } else if (e.key === "Escape") setOpen(false); }} />
      <ul id={id} role="listbox" aria-label="Suggestions" className={list.length ? "absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-line bg-raised shadow-lg" : "hidden"}>{list.map((s, i) => (
        <li key={s.text} id={`${id}-${i}`} role="option" aria-selected={i === at} className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 ${i === at ? "bg-accent/15" : ""}`} onMouseDown={(e) => { e.preventDefault(); take(s.text); }} onMouseEnter={() => setAt(i)}><span className="min-w-0 truncate">{s.text}</span><span className="shrink-0 text-[13px] text-soft">{s.fixed && "spelling fixed, "}{s.docs} {s.docs === 1 ? "note" : "notes"}</span></li>))}</ul>
    </div>
  );
}

const Marked = ({ text, clauses, tone }: { text: string; clauses: Clause[]; tone: (t: string) => string }) => <>{highlight(text, clauses).map((p, i) => (p.term ? <mark key={i} className="bg-transparent font-medium text-ink underline decoration-2 underline-offset-4" style={{ textDecorationColor: tone(p.term) }}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</>;
function Row({ h, n, r, method, tone, open, onOpen, onEdit, onDelete }: { h: Hit; n: number; r: Result; method: Method; tone: (t: string) => string; open: boolean; onOpen: () => void; onEdit: () => void; onDelete: () => void }) {
  const typedOf = (term: string) => r.clauses.find((c) => c.term === term || c.phrase?.some((p) => p.term === term))?.typed ?? term;
  const bars = method === "bm25" ? h.lexical!.hit.parts.map((p) => ({ name: p.typed, v: p.score, c: tone(p.typed) }))
    : method === "vector" ? h.semantic!.hit.parts.map((p) => ({ name: p.term, v: p.score, c: tone(typedOf(p.term)) }))
    : [...(h.lexical ? [{ name: "BM25 rank", v: 1 / (RRF_K + h.lexical.rank), c: TONES[0] }] : []), ...(h.semantic ? [{ name: "vector rank", v: 1 / (RRF_K + h.semantic.rank), c: TONES[1] }] : [])];
  const size = (hit: Hit) => (method === "bm25" ? hit.score : method === "vector" ? hit.semantic!.hit.parts.reduce((s, p) => s + Math.max(0, p.score), 0) : hit.score), widest = Math.max(...r.hits.map(size));
  return (
    <li className="well">
      <div className="flex items-start justify-between gap-3"><h3 className="font-medium leading-snug"><span className="mr-2 tabular-nums text-soft">{n}</span><Marked text={h.doc.title} clauses={r.clauses} tone={tone} /></h3><span className="shrink-0 font-mono text-sm tabular-nums">{h.score.toFixed(method === "bm25" ? 2 : method === "vector" ? 3 : 4)}</span></div>
      <p className="mt-1.5 text-sm text-soft"><Marked text={h.doc.body} clauses={r.clauses} tone={tone} /></p>
      <div className="mt-3 flex h-2.5 gap-px" aria-hidden>{bars.filter((b) => b.v > 0).map((b, i) => <span key={i} className="rounded-sm" style={{ width: `${(b.v / widest) * 100}%`, background: b.c }} />)}</div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]"><button type="button" aria-expanded={open} className="min-h-8 underline underline-offset-4" onClick={onOpen}>{open ? "Hide the reason" : "Why this rank"}</button><span className="text-soft">shard {h.shard + 1}</span>
        <button type="button" className="inline-flex min-h-8 items-center gap-1 text-soft hover:text-ink" aria-label={`Edit ${h.doc.title}`} onClick={onEdit}><Pencil size={13} aria-hidden />Edit</button><button type="button" className="inline-flex min-h-8 items-center gap-1 text-soft hover:text-ink" aria-label={`Delete ${h.doc.title}`} onClick={onDelete}><Trash2 size={13} aria-hidden />Delete</button></div>
      {open && <div className="mt-2 space-y-3 border-t border-line pt-3 text-[13px]">
        {method === "fused" && <p><span className="text-soft">Score = </span>{h.lexical ? `1/(${RRF_K}+${h.lexical.rank})` : "0"} from BM25 {h.lexical ? `(rank ${h.lexical.rank})` : "(not listed)"} + {h.semantic ? `1/(${RRF_K}+${h.semantic.rank})` : "0"} from vectors {h.semantic ? `(rank ${h.semantic.rank})` : "(not listed)"}</p>}
        {method !== "vector" && h.lexical && <table className="w-full text-left tabular-nums"><caption className="pb-1 text-left text-soft">BM25: weight x rarity x frequency</caption><thead className="text-soft"><tr>{["Word", "Count", "In notes", "Rarity", "Freq.", "Adds"].map((t) => <th key={t} className={`pr-2 font-normal last:pr-0 last:text-right ${t === "In notes" ? "max-sm:hidden" : ""}`}>{t}</th>)}</tr></thead><tbody>{h.lexical.hit.parts.map((p) => <tr key={p.typed} className="border-t border-line align-top"><td className="whitespace-nowrap py-1 pr-2"><span aria-hidden className="mr-1.5 inline-block size-2 rounded-full" style={{ background: tone(p.typed) }} />{p.term}</td><td className="py-1 pr-2">{p.tf}</td><td className="py-1 pr-2 max-sm:hidden">{p.df}</td><td className="py-1 pr-2">{p.idf.toFixed(2)}</td><td className="py-1 pr-2">{p.saturation.toFixed(2)}</td><td className="py-1 text-right">{p.score.toFixed(2)}</td></tr>)}</tbody></table>}
        {method !== "bm25" && h.semantic && <div><p className="text-soft">Vectors: cosine {h.semantic.hit.score.toFixed(3)}, split by query word</p><ul className="mt-1 flex flex-wrap gap-x-4">{h.semantic.hit.parts.map((p) => <li key={p.term} className="tabular-nums"><span aria-hidden className="mr-1.5 inline-block size-2 rounded-full" style={{ background: tone(typedOf(p.term)) }} />{p.term} {p.score >= 0 ? "+" : ""}{p.score.toFixed(3)}</li>)}</ul></div>}
      </div>}
    </li>
  );
}

function IndexView({ x, r, down, tone, onDown }: { x: Index; r: Result; down: number[]; tone: (t: string) => string; onDown: (i: number) => void }) {
  const terms = [...new Map(r.clauses.flatMap((c) => (c.phrase ? c.phrase.map((p) => [p.term, c.typed] as const) : [[c.term, c.typed] as const]))).entries()], [picked, pick] = useState(""), term = terms.some(([t]) => t === picked) ? picked : terms[0]?.[0];
  return (
    <div className="space-y-3">{x.shards.map((s, i) => { const off = down.includes(i); return (
      <div key={i} className={`well ${off ? "border-bad" : ""}`}><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">Shard {i + 1} <span className="font-normal text-soft">{off ? "not answering" : `${s.segments.length} segments`}</span></h3><button type="button" className="min-h-8 text-[13px] underline underline-offset-4" onClick={() => onDown(i)}>{off ? "Bring back" : "Take down"}</button></div>
        <ul className="mt-2 flex flex-wrap gap-2">{s.segments.map((g) => { const match = new Set(terms.flatMap(([t]) => g.postings.get(t)?.map((p) => p.doc) ?? [])); return (
          <li key={g.id} className="rounded-md border border-line bg-panel p-2"><span className="block text-[12px] text-soft">S{g.id}: {g.docs.length - g.dead.size} live{g.dead.size > 0 && <span className="text-bad">, {g.dead.size} dead</span>}</span>
            <span aria-hidden className="mt-1.5 grid grid-cols-8 gap-1">{g.docs.map((d, n) => <span key={d.id} title={`${d.title}${g.dead.has(n) ? " (dead)" : ""}`} className={`flex size-3 items-center justify-center rounded-[3px] text-[9px] leading-none ${g.dead.has(n) ? "border border-bad text-bad" : match.has(n) ? "bg-accent" : "bg-line"}`}>{g.dead.has(n) && "x"}</span>)}</span></li>); })}
          {s.buffer.length + s.deletes.length > 0 && <li className="rounded-md border border-dashed border-warn p-2 text-[12px] text-warn">Buffer: {s.buffer.length} to add, {s.deletes.filter((d) => s.segments.some((g) => g.docs.some((k, n) => k.id === d && !g.dead.has(n)))).length} to mark dead</li>}</ul></div>); })}
      <p className="text-[13px] text-soft">One square is one note. Blue squares hold a word from your search.</p>
      {term && <div className="well"><div className="flex flex-wrap gap-2" role="group" aria-label="Show postings for">{terms.map(([t, typed]) => <button key={t} type="button" aria-pressed={t === term} className="rounded-md border border-line px-2 py-1 font-mono text-[13px] aria-pressed:border-accent2" onClick={() => pick(t)}><span aria-hidden className="mr-1.5 inline-block size-2 rounded-full" style={{ background: tone(typed) }} />{t}</button>)}</div>
        <table className="mt-3 w-full text-left text-[13px]"><caption className="sr-only">Postings of {term}</caption><thead className="text-soft"><tr><th className="font-normal">Segment</th><th className="font-normal">Note and word positions</th></tr></thead><tbody className="font-mono">{x.shards.flatMap((s) => s.segments).filter((g) => g.postings.has(term)).slice(0, 7).map((g) => <tr key={g.id} className="border-t border-line align-top"><td className="py-1 pr-3">S{g.id}</td><td className="py-1 break-words">{g.postings.get(term)!.slice(0, 5).map((p) => <span key={p.doc} className={`mr-3 inline-block ${g.dead.has(p.doc) ? "text-bad line-through" : ""}`}>{g.docs[p.doc].id}<span className="text-soft"> {p.pos.map((v) => (v < 1000 ? `t${v}` : v - 1000)).join(",")}</span></span>)}</td></tr>)}</tbody></table><p className="mt-2 text-[13px] text-soft">t marks a position in the title.</p></div>}
    </div>
  );
}

function Quality({ rows, method, onPick }: { rows: { id: Method; label: string; mean: Scores; rows: { judged: { query: string; kind: string }; scores: Scores }[] }[]; method: Method; onPick: (q: string) => void }) {
  const now = rows.find((r) => r.id === method)!, kinds = ["exact words", "loose words", "misspelt", "phrase"], of = (r: typeof now, k: string) => { const l = r.rows.filter((q) => q.judged.kind === k); return l.reduce((n, q) => n + q.scores.ndcg, 0) / (l.length || 1); };
  return (
    <div className="space-y-4 text-sm">
      <table className="w-full text-left tabular-nums"><caption className="pb-2 text-left text-soft">Average over {now.rows.length} searches labelled by hand</caption><thead className="text-soft"><tr>{["Method", "Precision at 5", "Recall at 10", "NDCG at 10"].map((t) => <th key={t} className="pr-2 font-normal">{t}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.id} className={`border-t border-line ${r.id === method ? "font-semibold" : ""}`}><td className="py-1.5">{r.label}</td><td>{r.mean.precision.toFixed(2)}</td><td>{r.mean.recall.toFixed(2)}</td><td>{r.mean.ndcg.toFixed(2)}</td></tr>)}</tbody></table>
      <div><p className="label mb-2">NDCG by kind of search</p>{kinds.map((k) => <div key={k} className="mb-2"><span>{k}</span>{rows.map((r, i) => <div key={r.id} className="flex items-center gap-2 text-[13px]"><span className="w-14 text-soft">{r.label}</span><span className="h-2 flex-1 rounded-sm bg-line"><span className="block h-2 rounded-sm" style={{ width: pct(of(r, k)), background: TONES[i] }} /></span><span className="w-8 text-right tabular-nums">{of(r, k).toFixed(2)}</span></div>)}</div>)}</div>
      <p className="text-soft">Loose wording is the hard part. With so few short notes, word counts cannot learn that &quot;billed&quot; means &quot;charged&quot;, so vectors do not rescue those searches.</p>
      <div><p className="label mb-1">{now.label} by search, worst first</p><ul className="max-h-64 overflow-y-auto pr-2">{[...now.rows].sort((a, b) => a.scores.ndcg - b.scores.ndcg).map((q) => <li key={q.judged.query}><button type="button" className="flex min-h-9 w-full items-center justify-between gap-3 border-t border-line text-left hover:text-accent" onClick={() => onPick(q.judged.query)}><span>{q.judged.query}</span><span className={`tabular-nums ${q.scores.ndcg < 0.5 ? "text-bad" : ""}`}>{q.scores.ndcg.toFixed(2)}</span></button></li>)}</ul></div>
    </div>
  );
}

function VectorMap({ m, r, ef, setEf }: { m: Lsa; r: Result; ef: number; setEf: (n: number) => void }) {
  const [big, setBig] = useState<{ ef: number; recall: number; compared: number }[] | null>(null), here = useMemo(() => measureRecall(m.docs, m.graph, 5, ef), [m, ef]);
  const at = (v: number[]) => [(v[1] ?? 0), (v[2] ?? 0)] as const, all = [...m.docs, r.point].map(at), span = (k: 0 | 1) => { const l = all.map((p) => p[k]), lo = Math.min(...l), hi = Math.max(...l); return (n: number) => 14 + ((n - lo) / (hi - lo || 1)) * 332; }, sx = span(0), sy = span(1);
  const spot = (v: number[]) => { const [a, b] = at(v); return { cx: sx(a), cy: sy(b) * 0.72 }; }, step = new Map(r.path.map((id, i) => [id, i + 1])), hits = new Map(r.hits.map((h, i) => [h.doc.id, i + 1])), q = spot(r.point);
  const measure = () => {
    const rnd = random(3), mid = Array.from({ length: 20 }, () => Array.from({ length: 16 }, () => rnd() - 0.5)), vecs = Array.from({ length: 600 }, (_, i) => { const v = mid[i % 20].map((c) => c + (rnd() - 0.5) * 0.9), n = Math.sqrt(dot(v, v)); return v.map((a) => a / n); }), g = buildHnsw(vecs);
    setBig([5, 10, 20, 40].map((e) => ({ ef: e, ...measureRecall(vecs, g, 5, e) })));
  };
  return (
    <div className="space-y-4">
      <svg viewBox="0 0 360 268" role="img" aria-label={`Map of ${m.ids.length} notes. The graph search compared ${step.size} of them.`} className="w-full rounded-lg border border-line bg-bg">
        {(m.graph.links[0] ?? []).flatMap((l, i) => l.filter((o) => o > i || !m.graph.links[0][o]?.includes(i)).map((o) => { const a = spot(m.docs[i]), b = spot(m.docs[o]); return <line key={`${i}-${o}`} x1={a.cx} y1={a.cy} x2={b.cx} y2={b.cy} stroke="var(--color-line)" strokeWidth={0.7} />; }))}
        {m.ids.map((id, i) => <circle key={id} {...spot(m.docs[i])} r={hits.has(id) ? 6 : 3.5} fill={hits.has(id) ? "var(--color-accent)" : step.has(id) ? "var(--color-traffic)" : "var(--color-panel)"} stroke={step.has(id) ? "none" : "var(--color-soft)"}><title>{id}</title></circle>)}
        {m.ids.map((id, i) => hits.has(id) && <text key={id} x={spot(m.docs[i]).cx} y={spot(m.docs[i]).cy - 9} textAnchor="middle" fontSize={11} fill="var(--color-ink)" stroke="var(--color-bg)" strokeWidth={3} paintOrder="stroke">{hits.get(id)}</text>)}
        {r.path.length > 0 && <path d={`M${q.cx - 7} ${q.cy}h14M${q.cx} ${q.cy - 7}v14`} stroke="var(--color-ink)" strokeWidth={2.5} />}
      </svg>
      <p className="text-[13px] text-soft">Numbers are the results on the left. The cross is your search. Orange notes were compared, hollow ones were skipped. The map shows 2 of {m.docs[0]?.length ?? 0} dimensions, so near on the map is only roughly near. With this few notes the graph saves little work. The 600 vector test below shows where it pays.</p>
      <Slider label="Candidates kept while searching" value={ef} min={5} max={40} step={5} onChange={setEf} />
      <dl className="grid grid-cols-2 gap-4"><Stat label="Recall at 5, against exact" value={pct(here.recall)} /><Stat label="Notes compared" value={`${here.compared.toFixed(0)} of ${m.ids.length}`} /></dl>
      <button type="button" className="btn" onClick={measure}>Measure on 600 made-up vectors</button>
      {big && <table className="w-full text-left text-sm tabular-nums"><thead className="text-soft"><tr><th className="font-normal">Candidates</th><th className="font-normal">Recall at 5</th><th className="font-normal">Compared of 600</th></tr></thead><tbody>{big.map((b) => <tr key={b.ef} className="border-t border-line"><td className="py-1">{b.ef}</td><td>{(b.recall * 100).toFixed(1)}%</td><td>{b.compared.toFixed(0)}</td></tr>)}</tbody></table>}
    </div>
  );
}

"use client";
import { useMemo, useState } from "react";
import { Choice, Note } from "@/components/ui";
import { describe, explore, finished, LEVELS, open, SCENARIOS, step, waits, type Level } from "./shared-databases.ts";
type Id = keyof typeof SCENARIOS;
const IDS = Object.keys(SCENARIOS) as Id[];
const NAMES: Record<Level, string> = { uncommitted: "Read uncommitted", committed: "Read committed", snapshot: "Snapshot", serializable: "Serializable" };
export default function Isolation() {
  const [id, setId] = useState<Id>("skew"), [level, setLevel] = useState<Level>("snapshot"), [order, setOrder] = useState<number[]>(SCENARIOS.skew.order);
  const s = SCENARIOS[id], d = order.reduce((x, i) => step(x, s, i), open(s, level)), over = finished(d), broken = over && s.broken(d);
  const grid = useMemo(() => IDS.map((k) => ({ k, cells: LEVELS.map((l) => explore(SCENARIOS[k], l)) })), []);
  const load = (k: Id, l: Level) => { setId(k); setLevel(l); setOrder(SCENARIOS[k].order); };
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Run two transactions at once</h2>
      <p className="mt-1 text-sm text-soft">A small multi-version store runs in this page. Pick a situation and an isolation level, then replay it or choose the order yourself.</p>
      <div className="mt-5 space-y-4"><Choice label="Situation" value={id} options={IDS.map((k) => ({ id: k, label: SCENARIOS[k].name }))} onChange={(k) => load(k, level)} /><Choice label="Isolation level" value={level} options={LEVELS.map((l) => ({ id: l, label: NAMES[l] }))} onChange={(l) => load(id, l)} /></div>
      <p className="mt-5">{s.story}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{s.txns.map((ops, i) => { const t = d.txns[i], wait = waits(d, s, i); return (
        <section key={i} className="well" aria-label={`Transaction ${i + 1}`}><div className="flex justify-between gap-2"><h3 className="font-medium">T{i + 1}</h3><span className={`text-sm ${wait ? "text-warn" : { active: "text-soft", committed: "text-good", aborted: "text-bad" }[t.status]}`}>{wait ? "waiting for a row lock" : t.status === "active" ? "open" : t.status}</span></div>
          <ol className="mt-2 space-y-1 font-mono text-[13px]">{ops.map((op, k) => { const next = k === t.at && t.status === "active"; return <li key={k} aria-current={next ? "step" : undefined} className={`rounded border px-2 py-1 ${next ? "border-accent bg-accent/15" : "border-transparent text-soft"}`}>{describe(op)}{next && " (next)"}</li>; })}</ol>
          <button type="button" className="btn mt-3 w-full" disabled={t.status !== "active" || wait} onClick={() => setOrder([...order, i])}>Run next step of T{i + 1}</button></section>); })}</div>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn btn-main" onClick={() => setOrder([])}>Choose the order yourself</button><button type="button" className="btn" onClick={() => setOrder(s.order)}>Replay the risky order</button><button type="button" className="btn" disabled={!order.length} onClick={() => setOrder(order.slice(0, -1))}>Step back</button></div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div><h3 className="font-medium">What happened</h3><ol className="mt-2 min-h-28 space-y-1 font-mono text-[13px]">{d.log.map((l, i) => <li key={i} className={l.bad ? "text-bad" : "text-soft"}>T{l.by + 1} {l.text}</li>)}</ol></div>
        <div><h3 className="font-medium">Stored versions</h3><ul className="mt-2 space-y-1 font-mono text-[13px]">{Object.entries(d.data).filter(([, v]) => v.length).map(([k, v]) => <li key={k} className="flex flex-wrap items-center gap-1.5"><span className="text-soft">{k}</span>{v.map((x, i) => <span key={i} className={`rounded border px-1.5 ${x.at === null ? "border-warn text-warn" : "border-line"}`}>{x.value} {x.at === null ? "open" : `@${x.at}`}</span>)}</li>)}</ul></div>
      </div>
      <div className="mt-4"><Note tone={broken ? "border-bad" : over ? "border-good" : "border-accent"}>{broken ? `Broken: ${s.harm}.` : over ? (d.log.some((l) => l.bad) ? "Safe. One transaction was aborted and the application should run it again." : "Safe. The result is the same as running one transaction after the other.") : "Both are still in progress. Pick which one takes the next step."}</Note></div>
      <h3 className="mt-6 font-medium">Can it go wrong?</h3><p className="text-sm text-soft">Every possible order was run just now. Select a cell to see it.</p>
      <div className="mt-3 grid grid-cols-[minmax(0,1.1fr)_repeat(4,minmax(0,1fr))] gap-1 text-[12px] sm:text-sm"><span />{LEVELS.map((l) => <span key={l} className="self-end break-words text-soft">{NAMES[l]}</span>)}{grid.map(({ k, cells }) => [<span key={k} className="self-center">{SCENARIOS[k].name}</span>, ...cells.map((c, i) => <button key={k + i} type="button" aria-pressed={k === id && LEVELS[i] === level} aria-label={`${SCENARIOS[k].name} at ${NAMES[LEVELS[i]]}: ${c.broken} of ${c.orders} orders go wrong`} onClick={() => load(k, LEVELS[i])} className={`min-h-11 rounded border tabular-nums ${c.broken ? "border-bad bg-bad/15" : "border-good bg-good/15"} ${k === id && LEVELS[i] === level ? "outline-2 outline-ink" : ""}`}>{c.broken ? "yes" : "no"}<span className="block text-[11px] text-soft">{c.broken}/{c.orders}</span></button>)])}</div>
      <p className="mt-3 text-sm text-soft">Real databases differ. The SQL standard allows phantoms at repeatable read, while snapshot stores such as this one prevent them. Serializable here checks at commit whether anything read has changed.</p>
    </div>
  );
}

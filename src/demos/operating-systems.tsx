"use client";
import { Pause, Play } from "lucide-react";
import { useMemo, useState } from "react";
import { Choice, Note, Slider, Stat, useClock } from "@/components/ui";
import { count, PATTERNS, POLICIES, run, type Policy } from "./shared-operating-systems.ts";
type Id = keyof typeof PATTERNS;
const NAMES: Record<Policy, string> = { fifo: "Oldest first", lru: "Least recently used", clock: "Clock", best: "Perfect foresight" };
const RESULT = { tlb: "TLB hit", memory: "in memory", fault: "page fault" };
const TONE = { tlb: "border-good bg-good/15", memory: "border-accent bg-accent/15", fault: "border-bad bg-bad/15" };
export default function Paging() {
  const [id, setId] = useState<Id>("mixed"), [policy, setPolicy] = useState<Policy>("lru"), [frames, setFrames] = useState(3), [tlb, setTlb] = useState(2), [at, setAt] = useState(9), [on, setOn] = useState(false);
  const { refs } = PATTERNS[id], log = useMemo(() => run(refs, frames, tlb, policy), [refs, frames, tlb, policy]), i = Math.min(at, refs.length - 1), a = log[i], soFar = log.slice(0, i + 1);
  const ref = useClock<HTMLDivElement>(on, 800, () => (i >= refs.length - 1 ? setOn(false) : setAt(i + 1)));
  const totals = POLICIES.map((p) => ({ p, faults: count(run(refs, frames, tlb, p), "fault"), more: count(run(refs, frames + 1, tlb, p), "fault") }));
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Fit a program into too little memory</h2>
      <p className="mt-1 text-sm text-soft">A program touches pages in the order below. Only a few fit in memory, so each fault must choose a page to throw out.</p>
      <div className="mt-5 grid gap-4 lg:grid-cols-2"><div><p className="label mb-2">Program</p><Choice label="Program" value={id} options={(Object.keys(PATTERNS) as Id[]).map((x) => ({ id: x, label: PATTERNS[x].name }))} onChange={(x) => { setId(x); setAt(9); }} /></div><div><p className="label mb-2">Which page to replace</p><Choice label="Replacement policy" value={policy} options={POLICIES.map((p) => ({ id: p, label: NAMES[p] }))} onChange={setPolicy} /></div></div>
      <div className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-3"><Slider label="Memory frames" value={frames} min={2} max={6} onChange={setFrames} /><Slider label="TLB entries" value={tlb} min={1} max={4} onChange={setTlb} /><Slider label="Step" value={i + 1} min={1} max={refs.length} onChange={(n) => { setAt(n - 1); setOn(false); }} /></div>
      <ol className="mt-4 flex flex-wrap gap-1" aria-label="Page accesses">{log.map((x, k) => <li key={k} aria-current={k === i ? "step" : undefined} className={`grid h-11 w-9 place-items-center rounded border text-sm leading-none tabular-nums ${k > i ? "border-line text-soft" : TONE[x.result]} ${k === i ? "outline-2 outline-ink" : ""}`}>{x.page}<span className="text-[11px]">{k > i ? "" : { tlb: "tlb", memory: "mem", fault: "fault" }[x.result]}</span></li>)}</ol>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="well"><p className="label">Memory frames</p><ol className="mt-2 flex flex-wrap gap-2">{a.frames.map((p, k) => <li key={k} className={`grid h-12 w-12 place-items-center rounded border tabular-nums ${k === a.slot ? TONE[a.result] : "border-line"}`}>{p ?? <span className="text-[12px] text-soft">free</span>}</li>)}</ol></div>
        <div className="well"><p className="label">TLB, newest first</p><ol className="mt-2 flex flex-wrap gap-2">{a.tlb.map((p) => <li key={p} className="grid h-12 min-w-12 place-items-center rounded border border-line px-2 text-sm tabular-nums">{p} → {a.frames.indexOf(p)}</li>)}</ol></div>
      </div>
      <div className="mt-4 flex flex-wrap items-start gap-4"><button type="button" className="btn btn-main" onClick={() => { if (i >= refs.length - 1) setAt(0); setOn(!on); }}>{on ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on ? "Pause" : i >= refs.length - 1 ? "Play again" : "Play"}</button><div className="min-w-0 flex-1 basis-72"><Note tone={a.result === "fault" ? "border-bad" : "border-good"}>Page {a.page}: {RESULT[a.result]}. {a.result === "fault" ? (a.evicted ? `Page ${a.evicted} was thrown out, and its TLB entry with it.` : "A free frame was used.") : a.result === "memory" ? "The page was present, but its address had to be looked up in the page table." : "The address was already known, so no table lookup was needed."}</Note></div></div>
      <dl className="mt-4 grid grid-cols-3 gap-4"><Stat label="TLB hits" value={count(soFar, "tlb")} /><Stat label="Table lookups" value={count(soFar, "memory")} /><Stat label="Page faults" value={count(soFar, "fault")} tone="text-bad" /></dl>
      <table className="mt-5 w-full border-t border-line text-left text-sm"><caption className="pt-4 pb-2 text-left text-soft">Faults for the whole program</caption><thead><tr className="text-soft"><th className="py-1 font-normal">Policy</th><th className="font-normal">{frames} frames</th><th className="font-normal">{frames + 1} frames</th></tr></thead><tbody>{totals.map(({ p, faults, more }) => <tr key={p} className="border-t border-line tabular-nums"><th className={`py-2 font-normal ${p === policy ? "text-accent" : ""}`}>{NAMES[p]}</th><td>{faults}</td><td className={more > faults ? "text-warn" : ""}>{more}{more > faults && " (more memory, more faults)"}</td></tr>)}</tbody></table>
    </div>
  );
}

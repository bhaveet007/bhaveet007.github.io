"use client";
import { motion } from "framer-motion";
import { Check, Pause, Play, RotateCcw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { AGENTS, EDGES, GATES, KINDS, NODES, related, run } from "@/simulations/agents.ts";
import { Choice, Note, Stat, useClock } from "./ui";
export function AgentRun() {
  const [defect, setDefect] = useState<"no" | "yes">("yes"), [cache, setCache] = useState<"off" | "on">("on"), [at, setAt] = useState(-1), [playing, setPlaying] = useState(false), [picked, setPicked] = useState<string | null>(null);
  const frames = useMemo(() => run(defect === "yes", cache === "on"), [defect, cache]), without = useMemo(() => run(defect === "yes", false).at(-1)!.tokens, [defect]);
  const f = at < 0 ? null : frames[at], end = at === frames.length - 1;
  const ref = useClock<HTMLDivElement>(playing && !end, 1300, () => setAt((a) => Math.min(a + 1, frames.length - 1)));
  const agent = AGENTS.find((a) => a.id === (picked ?? f?.agent ?? "plan"))!, idx = AGENTS.indexOf(agent), reset = () => { setAt(-1); setPlaying(false); };
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div className="flex flex-wrap gap-x-8 gap-y-4">
        <div><p className="label mb-2">Plant a defect in the code</p><Choice label="Plant a defect" value={defect} options={[{ id: "yes", label: "Yes" }, { id: "no", label: "No" }]} onChange={(v) => { setDefect(v); reset(); }} /></div>
        <div><p className="label mb-2">Local-first cache</p><Choice label="Local-first cache" value={cache} options={[{ id: "on", label: "On" }, { id: "off", label: "Off" }]} onChange={(v) => { setCache(v); reset(); }} /></div></div>
        <div className="flex gap-2"><button type="button" className="btn btn-main" onClick={() => { setPicked(null); if (end || at < 0) setAt(0); setPlaying(end || !playing); }}>{playing && !end ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{end ? "Run again" : playing ? "Pause" : at < 0 ? "Run the workflow" : "Continue"}</button><button type="button" className="btn" onClick={reset}><RotateCcw size={16} aria-hidden />Reset</button></div></div>
      <ol className="mt-6 grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Agents, in order">{AGENTS.map((a, i) => { const now = f?.agent === a.id, bad = now && f.failed; return (
        <li key={a.id}><button type="button" aria-pressed={agent.id === a.id} onClick={() => setPicked(a.id)} className={`relative h-full min-h-20 w-full rounded-lg border p-3 text-left transition-colors ${bad ? "border-bad" : now ? "border-accent2 bg-raised" : agent.id === a.id ? "border-accent" : "border-line hover:border-soft"}`}>
          <span className="block pr-4 font-medium">{i + 1}. {a.name}</span><span className="text-[13px] text-soft">{bad ? "Sent back" : now ? "Working" : a.gates.length ? `${a.gates.length} gate${a.gates.length > 1 ? "s" : ""}` : "Checked by the next agent"}</span>
          {now && <motion.span layoutId="agent" aria-hidden className={`absolute right-3 top-3 size-2.5 rounded-full ${bad ? "bg-bad" : "bg-accent2"}`} />}</button></li>); })}</ol>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="well"><h3 className="text-lg font-medium">{agent.name} agent</h3><p className="mt-1">{agent.does}</p><dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-soft">Needs</dt><dd>{agent.input}</dd></div><div><dt className="text-soft">Produces</dt><dd>{agent.output}</dd></div><div><dt className="text-soft">Waits for</dt><dd>{idx ? AGENTS[idx - 1].name : "A person's request"}</dd></div><div><dt className="text-soft">Gates</dt><dd>{agent.gates.join(", ") || "None of its own"}</dd></div></dl></div>
        <div className="well"><h3 className="text-sm font-medium">Review gates: {f?.passed ?? 0} of {GATES.length} passed</h3><ol className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">{GATES.map((g, i) => { const ok = i < (f?.passed ?? 0), bad = f?.failed === g.name; return <li key={g.name} className={`flex items-center gap-2 ${ok || bad ? "" : "text-soft"}`}><span className={`grid size-5 shrink-0 place-items-center rounded-full border ${bad ? "border-bad text-bad" : ok ? "border-good text-good" : "border-line"}`}>{bad ? <X size={12} aria-label="Failed" /> : ok ? <Check size={12} aria-label="Passed" /> : null}</span>{g.name}</li>; })}</ol></div></div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_auto]"><Note tone={f?.failed ? "border-bad" : undefined}>{f?.note ?? "Eight of the agent roles, shown working through one change."}</Note><dl className="flex gap-8"><Stat label="Tokens so far" value={(f?.tokens ?? 0).toLocaleString("en")} /><Stat label="Full run, no cache" value={without.toLocaleString("en")} /></dl></div>
      <p className="mt-4 text-sm text-soft">A demonstration with illustrative gate names and token counts. It isn&apos;t connected to any employer&apos;s systems.</p>
    </div>
  );
}
export function Graph() {
  const [id, setId] = useState("a1"), on = related(id), me = NODES.find((n) => n.id === id)!;
  const pos = (n: (typeof NODES)[0]) => ({ x: 90 + KINDS.indexOf(n.kind) * 200, y: 70 + n.row * 80 });
  return (
    <div className="panel p-4 sm:p-6"><h3 className="text-xl font-semibold">What does this change touch?</h3><p className="mt-2 max-w-[46rem] text-soft">A knowledge graph links tickets, requirements, APIs, files and pull requests. Select a node to see what an agent would need to read before changing it.</p>
      <div className="mt-5 overflow-x-auto" tabIndex={0} role="group" aria-label="Knowledge graph"><svg viewBox="0 0 980 270" className="w-full min-w-[820px]">
        {KINDS.map((k, i) => <text key={k} x={90 + i * 200} y={22} textAnchor="middle" fill="var(--color-soft)" fontSize="14">{k}s</text>)}
        {EDGES.map(([a, b]) => { const p = pos(NODES.find((n) => n.id === a)!), q = pos(NODES.find((n) => n.id === b)!), lit = on.has(a) && on.has(b); return <path key={a + b} d={`M${p.x + 72} ${p.y}C${p.x + 100} ${p.y} ${q.x - 100} ${q.y} ${q.x - 72} ${q.y}`} fill="none" style={{ transition: "stroke 0.3s" }} stroke={lit ? "var(--color-accent)" : "var(--color-line)"} strokeWidth={lit ? 3 : 1.5} />; })}
        {NODES.map((n) => { const p = pos(n), lit = on.has(n.id); return <g key={n.id} role="button" tabIndex={0} aria-pressed={n.id === id} aria-label={`${n.kind} ${n.label}`} onClick={() => setId(n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setId(n.id); } }} className="cursor-pointer"><rect x={p.x - 72} y={p.y - 22} width="144" height="44" rx="8" fill={lit ? "var(--color-raised)" : "var(--color-bg)"} stroke={n.id === id ? "var(--color-accent2)" : lit ? "var(--color-accent)" : "var(--color-line)"} strokeWidth={n.id === id ? 2.5 : 1.5} /><text x={p.x} y={p.y + 5} textAnchor="middle" fontSize="14" fill={lit ? "var(--color-ink)" : "var(--color-soft)"} fontFamily="var(--font-mono)">{n.label}</text></g>; })}
      </svg></div><p role="status" className="mt-3">{me.label} is linked to {on.size - 1} other items: {NODES.filter((n) => on.has(n.id) && n.id !== id).map((n) => n.label).join(", ")}.</p></div>
  );
}

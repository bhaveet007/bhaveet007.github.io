"use client";
import { Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AlertTriangle, CircleX, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { links, scenarios, services, type Health, type Service } from "@/content/system";
import { Choice, Note, useClock } from "../ui";
type Data = { service: Service; health?: Health; on: boolean };
const LOOK = { degraded: ["border-warn text-warn", "Degraded", AlertTriangle], down: ["border-bad text-bad", "Down", CircleX], protected: ["border-good text-good", "Protected", ShieldCheck] } as const;
function ServiceNode({ data }: NodeProps<Node<Data>>) {
  const h = data.health && LOOK[data.health], Icon = h?.[2];
  return (
    <div className={`w-40 rounded-lg border bg-raised px-3 py-2 text-center transition-colors ${data.on ? "border-accent2" : h ? h[0].split(" ")[0] : "border-line"}`}>
      <Handle type="target" position={Position.Top} className="!opacity-0" /><span className="block text-[15px] font-medium text-ink">{data.service.name}</span>
      <span className={`flex min-h-5 items-center justify-center gap-1 text-[13px] ${h ? h[0].split(" ")[1] : "text-soft"}`}>{Icon && <Icon size={13} aria-hidden />}{h ? h[1] : "Healthy"}</span><Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}
const nodeTypes = { service: ServiceNode };
export default function SystemMap() {
  const [picked, setPicked] = useState("order"), [sid, setSid] = useState<string>("none"), [at, setAt] = useState(0), [playing, setPlaying] = useState(false);
  const sc = scenarios.find((s) => s.id === sid), step = sc?.steps[at], svc = services.find((s) => s.id === picked)!;
  const ref = useClock<HTMLDivElement>(playing && !!sc, 3800, () => { if (at + 1 < sc!.steps.length) setAt(at + 1); else setPlaying(false); });
  const nodes = useMemo<Node<Data>[]>(() => services.map((s) => ({ id: s.id, type: "service", width: 160, height: 62, position: { x: s.x, y: s.y }, data: { service: s, health: step?.state[s.id], on: s.id === picked }, ariaLabel: `${s.name}. Press Enter for details.` })), [step, picked]);
  const edges = useMemo<Edge[]>(() => links.map(([a, b]) => { const bad = [a, b].some((x) => step?.state[x] === "down"), on = a === picked || b === picked; return { id: `${a}-${b}`, source: a, target: b, animated: !bad, style: { stroke: bad ? "var(--color-bad)" : on ? "var(--color-accent2)" : "var(--color-soft)", strokeWidth: on ? 3 : 1.5, strokeDasharray: bad ? "3 5" : undefined } }; }), [step, picked]);
  const rows: [string, string][] = [["API contract", svc.api], ["Owns", svc.owns], ["Storage", svc.store], ["Publishes", svc.publishes], ["Consumes", svc.consumes], ["When it fails", svc.fails]];
  return (
    <div ref={ref}>
      <Choice label="Failure scenario" value={sid} options={[{ id: "none", label: "Everything healthy" }, ...scenarios.map((s) => ({ id: s.id, label: s.name }))]} onChange={(v) => { setSid(v); setAt(0); setPlaying(v !== "none"); }} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0"><p className="mb-2 text-sm text-soft sm:hidden">Swipe the diagram sideways to see all of it.</p><div className="panel overflow-x-auto" role="group" aria-label="Architecture diagram"><div className="h-[520px] min-w-[600px] sm:h-[560px]"><ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodeClick={(_, n) => setPicked(n.id)} onKeyDown={(e) => { const id = (e.target as HTMLElement).dataset?.id; if (id && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setPicked(id); } }}
          fitView fitViewOptions={{ padding: "5%" }} minZoom={0.2} nodesDraggable={false} nodesConnectable={false} edgesFocusable={false} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false} /></div></div></div>
        <div className="panel p-5" aria-live="polite"><h3 className="text-xl font-semibold">{svc.name}</h3><p className="mt-2">{svc.does}</p><dl className="mt-4 space-y-3">{rows.map(([k, v]) => <div key={k}><dt className="label">{k}</dt><dd className={k === "API contract" ? "font-mono text-sm" : ""}>{v}</dd></div>)}</dl></div>
      </div>
      <div className="panel mt-5 p-5">{sc && step ? (<div className="grid items-start gap-4 lg:grid-cols-[1fr_auto]"><div><h3 className="mb-3 font-medium">{sc.name}: step {at + 1} of {sc.steps.length}</h3><Note>{step.note}</Note><p className="mt-3 text-sm text-soft">Pattern: {sc.pattern}</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={at === 0} onClick={() => { setPlaying(false); setAt(at - 1); }}>Back</button><button type="button" className="btn btn-main" disabled={at === sc.steps.length - 1} onClick={() => { setPlaying(false); setAt(at + 1); }}>Next</button><button type="button" className="btn" onClick={() => { if (!playing && at === sc.steps.length - 1) setAt(0); setPlaying(!playing); }}>{playing ? "Pause" : "Play"}</button></div></div>)
        : <p className="text-soft">Select a service to see what it owns, or pick a failure above to watch the system respond.</p>}</div>
    </div>
  );
}

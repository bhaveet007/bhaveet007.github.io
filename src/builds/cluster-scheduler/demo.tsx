"use client";
import { motion } from "framer-motion";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { useState } from "react";
import { Choice, Slider, useClock, useStill } from "@/components/ui";
import { MACHINES, RACKS, SERVICES, SLOTS } from "./catalog";
import { act, NAMES, nodeOf, rerun, RULES, step, usage, type Action, type Node, type Pod, type ServiceName, type State, type Strategy } from "./engine";

const PLANS: { id: Strategy; label: string; text: string }[] = [
  { id: "pack", label: "Pack tightly", text: "Fill each machine first. No rules about racks." },
  { id: "balanced", label: "Pack with safety rules", text: "Keep copies on different racks, then fill machines." },
  { id: "spread", label: "Spread out", text: "Keep copies apart and prefer the emptiest machine." },
];
const TINT: Record<ServiceName, string> = { checkout: "money", fraud: "ai", web: "data", search: "traffic", reports: "dist" };
const tint = (n: ServiceName, strength: number) => `color-mix(in oklab, var(--color-${TINT[n]}) ${strength}%, var(--color-panel))`;
const OPENING: { at: number; action: Action }[] = [{ at: 62, action: { type: "rack", rack: "A1", up: false } }];
type Clusters = Record<Strategy, State>;
const begin = (seed: number, history: typeof OPENING, until: number): Clusters => ({ pack: rerun(seed, "pack", history, until), balanced: rerun(seed, "balanced", history, until), spread: rerun(seed, "spread", history, until) });
const each = (c: Clusters, fn: (s: State) => State): Clusters => ({ pack: fn(c.pack), balanced: fn(c.balanced), spread: fn(c.spread) });
const percent = (n: number) => `${(100 * n).toFixed(n > 0.9995 || n < 0.1 ? 0 : 1)}%`;
const title = (p: Pod) => `${p.service}-${p.id}`;

export default function ClusterScheduler() {
  const [all, setAll] = useState(() => begin(1, OPENING, 67)), [plan, setPlan] = useState<Strategy>("balanced"), [picked, setPicked] = useState<number | null>(null), [nodeId, setNodeId] = useState("B1-1"), [service, setService] = useState<ServiceName>("checkout");
  const still = useStill(), [wanted, setWanted] = useState<boolean | null>(null), on = wanted ?? !still, s = all[plan];
  const ref = useClock<HTMLDivElement>(on, 900, () => setAll((c) => each(c, step)));
  const doIt = (a: Action) => setAll((c) => each(c, (old) => { const next = structuredClone(old); act(next, a); return next; }));
  const waiting = s.pods.filter((p) => !p.node), pod = s.pods.find((p) => p.id === picked) ?? waiting[0] ?? [...s.pods].sort((a, b) => b.boundAt - a.boundAt || b.id - a.id)[0];
  const node = nodeOf(s, nodeId) ?? s.nodes[0], releasing = s.services[service].rollout;
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-medium tabular-nums">Clock {s.now} s<span className="block text-sm font-normal text-soft">{s.nodes.filter((n) => n.alive).length} machines running, {s.pods.filter((p) => p.phase === "ready").length} of {s.pods.length} copies ready</span></p>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => setWanted(!on)}>{on ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on ? "Pause" : "Run"}</button>
          <button type="button" className="btn" onClick={() => { setWanted(false); setAll((c) => each(c, step)); }}><StepForward size={16} aria-hidden />One second</button>
          <button type="button" className="btn" onClick={() => { setAll(begin(s.rng, [], 60)); setPicked(null); }}><RotateCcw size={16} aria-hidden />Healthy start</button></div>
      </div>

      <section aria-label="Placement strategies" className="mt-5">
        <p className="mb-2 text-sm text-soft">Three clusters get the same traffic and the same failures. Pick one to look inside.</p>
        <div className="grid gap-3 md:grid-cols-3">{PLANS.map((p) => <Plan key={p.id} s={all[p.id]} name={p.label} text={p.text} on={p.id === plan} pick={() => { setPlan(p.id); setPicked(null); }} />)}</div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">{["A", "B"].map((zone) => (
        <section key={zone} aria-label={`Zone ${zone}`} className="rounded-lg border border-dashed border-line p-3">
          <h3 className="mb-2 text-sm font-medium">Zone {zone}</h3>
          <div className="grid gap-3 sm:grid-cols-2">{RACKS.filter((r) => r[0] === zone).map((rack) => { const dead = s.downRacks.includes(rack); return (
            <div key={rack} className={`rounded-lg border-2 bg-bg p-2 ${dead ? "border-bad" : "border-line"}`}>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Rack {rack}</span><button type="button" className="btn min-h-9 px-3 text-[13px]" onClick={() => doIt({ type: "rack", rack, up: dead })}>{dead ? "Restore power" : "Cut power"}</button></div>
              <div className="mt-2 space-y-2">{SLOTS.map((i) => { const n = nodeOf(s, `${rack}-${i}`); return n ? <Machine key={`${plan}-${n.id}`} s={s} n={n} plan={plan} still={still} picked={pod?.id} chosen={n.id === node?.id} pickPod={setPicked} pickNode={() => setNodeId(n.id)} /> : <div key={i} className="rounded border border-dashed border-line px-2 py-1 text-[12px] text-soft">Empty slot</div>; })}</div>
            </div>); })}</div>
        </section>))}</div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">{NAMES.map((n) => <li key={n} className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ background: tint(n, 75) }} aria-hidden />{n[0].toUpperCase()}: {n}</li>)}<li className="text-soft">Block area is reserved CPU. A dashed block is starting. The thin bar is memory.</li></ul>

      <div className="mt-4 min-h-14 rounded-lg border border-line p-3 text-sm"><span className="font-medium">Waiting for a place: {waiting.length || "none"}</span>
        {waiting.length > 0 && <ul className="mt-2 flex flex-wrap gap-2">{waiting.slice(0, 14).map((p) => <li key={p.id}><button type="button" className="min-h-9 rounded border border-dashed border-warn px-2" aria-pressed={p.id === pod?.id} onClick={() => setPicked(p.id)}>{title(p)}</button></li>)}</ul>}</div>

      <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-2">
        <section aria-label="Break and change things" className="space-y-5">
          <div><h3 className="font-medium">Machine {node.id}</h3><p className="text-sm text-soft">{MACHINES[node.machine].cpu} CPU, {MACHINES[node.machine].mem} GB, ₹{MACHINES[node.machine].price} an hour{node.reserved ? ", reserved for fraud checks" : ""}. Select a machine by its name in the racks.</p>
            <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={!node.alive && s.downRacks.includes(node.rack)} onClick={() => doIt({ type: "node", id: node.id, up: !node.alive })}>{node.alive ? "Stop" : "Repair"} {node.id}</button><button type="button" className="btn" aria-pressed={node.cordoned} disabled={!node.alive} onClick={() => doIt({ type: "drain", id: node.id, on: !node.cordoned })}>{node.cordoned ? "Return to service" : "Drain for maintenance"}</button></div></div>
          <Slider label="Traffic, times normal" value={s.traffic} min={0.5} max={3} step={0.5} unit="x" onChange={(level) => doIt({ type: "traffic", level })} />
          <div><h3 className="mb-2 font-medium">Release a new version</h3><Choice label="Service" value={service} options={NAMES.map((n) => ({ id: n, label: n }))} onChange={setService} />
            <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn" disabled={!!releasing} onClick={() => doIt({ type: "release", service, bad: false })}>Release a good one</button><button type="button" className="btn" disabled={!!releasing} onClick={() => doIt({ type: "release", service, bad: true })}>Release a broken one</button></div></div>
        </section>
        {pod && <Why s={s} pod={pod} pick={setPicked} />}
      </div>

      <section aria-label="Services" className="mt-6 border-t border-line pt-5"><h3 className="font-medium">Services</h3>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{NAMES.map((n) => { const v = s.services[n], spec = SERVICES[n], up = s.pods.filter((p) => p.service === n && p.phase === "ready").length, share = v.served / v.load; return (
          <li key={n} className="well text-sm"><div className="flex justify-between gap-2"><span className="font-medium">{n}</span><span className="text-soft">priority {spec.priority}</span></div>
            <p className={`tabular-nums ${up < v.desired ? "text-warn" : ""}`}>{up} of {v.desired} copies ready</p>
            <p className="tabular-nums text-soft">{spec.perCore ? `${percent(share)} of ${v.load.toFixed(0)} requests/s answered` : "Background work, can be paused"}</p>
            <p className="text-soft">{v.rollout ? `Version ${v.rollout.version}: ${v.rollout.phase === "canary" ? "testing on one copy" : "rolling out"}` : `Version ${v.stable}`}</p>{v.blocked && <p className="text-warn">{v.blocked}</p>}</li>); })}
          <li className="well text-sm" role="log" aria-label="Recent activity"><span className="font-medium">What happened</span><ul className="mt-1 space-y-1">{s.log.slice(0, 4).map((e, i) => <li key={i + e} className={i ? "text-soft" : ""}>{e}</li>)}</ul></li></ul></section>
      <p className="mt-4 text-sm text-soft">The controllers and the scheduler run in this tab. Machines, traffic and prices are simulated, and time is shortened: a machine counts as failed after {RULES.grace} s.</p>
    </div>
  );
}

function Plan({ s, name, text, on, pick }: { s: State; name: string; text: string; on: boolean; pick: () => void }) {
  const live = NAMES.filter((n) => SERVICES[n].perCore), asked = live.reduce((n, x) => n + s.services[x].asked, 0), answered = live.reduce((n, x) => n + s.services[x].answered, 0);
  const worst = live.reduce((a, b) => (s.services[b].worst < s.services[a].worst ? b : a)), low = s.services[worst].worst, price = s.nodes.filter((n) => n.alive).reduce((c, n) => c + MACHINES[n.machine].price, 0);
  const pts = s.history.slice(-60).map((h, i) => `${i * 4} ${3 + (1 - h.served) * 34}`);
  return (
    <button type="button" aria-pressed={on} onClick={pick} className={`rounded-lg border-2 p-3 text-left text-sm transition-colors ${on ? "border-accent bg-accent/10" : "border-line bg-bg hover:border-soft"}`}>
      <span className="flex justify-between gap-2"><span className="font-medium">{name}</span>{on && <span>Shown below</span>}</span><span className="block text-soft">{text}</span>
      <span className="mt-2 grid grid-cols-2 gap-x-3 tabular-nums"><span><span className="block text-lg font-semibold">₹{price}/h</span><span className="text-soft">₹{s.cost.toFixed(2)} so far</span></span><span><span className="block text-lg font-semibold">{(100 * answered / asked).toFixed(2)}%</span><span className="text-soft">requests answered</span></span></span>
      <svg viewBox="0 0 240 40" className="mt-2 h-10 w-full" preserveAspectRatio="none" aria-hidden><path d={`M0 3H240`} stroke="var(--color-line)" /><path d={`M${pts.join("L")}`} fill="none" stroke="var(--color-accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" /></svg>
      <span className="block text-soft">Answered over the last minute, average of services</span>
      <span className={`mt-1 block ${low < 0.5 ? "text-bad" : ""}`}>{low > 0.995 ? "No service has dipped" : `Worst second: ${worst} answered ${percent(low)}`}</span>
    </button>
  );
}

function Machine({ s, n, plan, still, picked, chosen, pickPod, pickNode }: { s: State; n: Node; plan: string; still: boolean; picked?: number; chosen: boolean; pickPod: (id: number) => void; pickNode: () => void }) {
  const cap = MACHINES[n.machine], used = usage(s, n.id), silent = s.now - n.heartbeat;
  const state = s.now < n.bootAt ? "Starting up" : !n.ready ? "Failed" : !n.alive ? `Silent ${silent} s` : n.cordoned ? "Draining" : `${used.cpu}/${cap.cpu} CPU`;
  return (
    <div className={`rounded border p-1.5 ${chosen ? "border-accent" : !n.alive ? "border-bad" : n.cordoned ? "border-warn" : "border-line"} bg-panel`}>
      <div className="flex items-center justify-between gap-2 text-[12px]"><button type="button" className="min-h-6 font-medium underline decoration-line underline-offset-4" aria-pressed={chosen} aria-label={`Select machine ${n.id}`} onClick={pickNode}>{n.id}{n.reserved ? ", reserved" : ""}</button><span className={`tabular-nums ${!n.alive ? "text-bad" : "text-soft"}`}>{state}</span></div>
      <div className={`mt-1 flex gap-px overflow-hidden rounded bg-raised ${n.machine === "large" ? "h-16" : "h-8"} ${n.alive ? "" : "opacity-45"}`}>{s.pods.filter((p) => p.node === n.id).map((p) => (
        <motion.button key={p.id} layoutId={still ? undefined : `${plan}-${p.id}`} transition={{ duration: 0.45 }} type="button" tabIndex={-1} title={`${title(p)}, ${p.phase}, version ${p.version}`} aria-label={`${title(p)}, ${p.phase}`} onClick={() => pickPod(p.id)}
          className={`grid shrink-0 place-items-center rounded-sm border text-[12px] font-medium text-ink ${p.phase === "ready" ? "" : "border-dashed"}`}
          style={{ width: `calc(${(100 * SERVICES[p.service].cpu) / cap.cpu}% - 1px)`, background: tint(p.service, p.phase === "ready" ? 38 : 8), borderColor: p.id === picked ? "var(--color-ink)" : `var(--color-${TINT[p.service]})`, borderWidth: p.id === picked ? 2 : 1 }}>{p.service[0].toUpperCase()}{p.version > 1 ? p.version : ""}</motion.button>))}</div>
      <div className="mt-1 h-1 rounded bg-raised" role="img" aria-label={`${used.mem} of ${cap.mem} GB memory reserved`}><div className="h-1 rounded bg-soft" style={{ width: `${(100 * used.mem) / cap.mem}%` }} /></div>
    </div>
  );
}

function Why({ s, pod, pick }: { s: State; pod: Pod; pick: (id: number) => void }) {
  const order = [...pod.checks].sort((a, b) => Number(!!a.fail) - Number(!!b.fail) || b.score - a.score);
  return (
    <section aria-label="Placement explained" className="min-w-0 text-sm">
      <h3 className="text-base font-medium">{pod.node ? `Why ${title(pod)} is on ${pod.node}` : `Why ${title(pod)} is waiting`}</h3>
      <label className="mt-2 block"><span className="label">Workload</span><select className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-raised px-3" value={pod.id} onChange={(e) => pick(+e.target.value)}>{s.pods.map((p) => <option key={p.id} value={p.id}>{title(p)}, {p.node ?? "waiting"}</option>)}</select></label>
      <p className="mt-3">{pod.note} <span className="text-soft">It needs {SERVICES[pod.service].cpu} CPU and {SERVICES[pod.service].mem} GB.</span></p>
      {order.length > 0 && <table className="mt-2 w-full text-left"><caption className="sr-only">Every machine, as it was judged</caption><thead className="text-soft"><tr><th className="font-normal">Machine</th><th className="font-normal">{pod.node ? "Judged when it was placed" : "Judged this second"}</th></tr></thead>
        <tbody>{order.map((c) => <tr key={c.node} className="border-t border-line"><td className="py-1 pr-3 tabular-nums">{c.node}</td><td className="py-1">{c.fail ? <span className="text-soft">No: {c.fail}</span> : <span className="flex items-center gap-2"><span className="w-16 shrink-0 tabular-nums">Score {c.score}</span><span className="h-2 rounded bg-accent" style={{ width: `${c.score * 0.5}%` }} aria-hidden />{c.node === pod.node && <span>chosen</span>}</span>}</td></tr>)}</tbody></table>}
    </section>
  );
}

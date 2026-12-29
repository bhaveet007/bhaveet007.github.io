"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Slider, Stat } from "@/components/ui";
import { EPOCH_MS, replay, STEP_BACK, type Action, type Policy } from "./shared-design-problems";

const issue = (count: number): Action => ({ kind: "issue", count }), tick: Action = { kind: "tick" }, back: Action = { kind: "back" };
const START = [issue(3), tick, tick, issue(3), tick, issue(3), back, issue(3), tick, issue(3)], LIMIT = 40;
const TEXT: Record<Policy, string> = {
  naive: "Trust the clock. When it steps back, old time and sequence pairs come round again.",
  wait: "Refuse to issue until the clock passes the last time used. IDs stay unique, but callers must wait or try another machine.",
  logical: "Never go below the last time used. Nothing is refused, but the time inside the ID runs slightly ahead of the clock.",
};
const PARTS = [{ name: "Time", bits: 41, c: "bg-accent/20 border-accent/60" }, { name: "Machine", bits: 10, c: "bg-traffic/20 border-traffic/60" }, { name: "Sequence", bits: 12, c: "bg-money/20 border-money/60" }];

export default function UniqueIds() {
  const [actions, setActions] = useState(START), [policy, setPolicy] = useState<Policy>("naive"), [machine, setMachine] = useState(7);
  const r = useMemo(() => replay(actions, policy, machine), [actions, policy, machine]), full = actions.length >= LIMIT, top = r.ids[0];
  const act = (a: Action) => setActions([...actions, a]), values = top ? [`+${top.ms - EPOCH_MS} ms`, machine, top.seq] : ["none", machine, "none"];
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-xl font-semibold">Unique IDs when the clock goes backwards</h2>
      <p className="mt-1 max-w-[44rem] text-soft">Each machine makes 64-bit IDs on its own from the time, its number and a counter. Change the rule and the same events are run again.</p>
      <div className="mt-4"><Choice label="When the clock steps back" value={policy} options={[{ id: "naive", label: "Trust the clock" }, { id: "wait", label: "Wait it out" }, { id: "logical", label: "Hold the last time" }]} onChange={setPolicy} /></div>
      <p className="mt-2 text-sm text-soft">{TEXT[policy]}</p>
      <div className="mt-5 grid grid-cols-[2fr_1.2fr_1.2fr] gap-0.5" aria-label="Parts of the newest ID">{PARTS.map((p, i) => <div key={p.name} className={`min-w-0 rounded border p-2 sm:p-3 ${p.c}`}><span className="block text-[13px] text-soft">{p.name}<span className="block">{p.bits} bits</span></span><span className="font-medium tabular-nums">{values[i]}</span></div>)}</div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" disabled={full} onClick={() => act(issue(3))}>Issue 3 IDs</button><button type="button" className="btn" disabled={full} onClick={() => act(issue(5000))}>Issue 5,000 at once</button>
        <button type="button" className="btn" disabled={full} onClick={() => act(tick)}>Clock forward 1 ms</button><button type="button" className="btn" disabled={full} onClick={() => act(back)}>Clock back {STEP_BACK} ms</button><button type="button" className="btn" onClick={() => setActions(START)}>Reset</button>
      </div>
      {full && <p className="mt-2 text-sm text-warn">That is {LIMIT} events, the most this demo keeps. Reset to continue.</p>}
      <div className="mt-4 max-w-sm"><Slider label="Machine number" value={machine} min={0} max={1023} onChange={setMachine} /></div>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Clock now" value={`${r.clock >= EPOCH_MS ? "+" : ""}${r.clock - EPOCH_MS} ms`} /><Stat label="Issued" value={r.issued.toLocaleString("en-IN")} /><Stat label="Repeated IDs" value={r.repeats.toLocaleString("en-IN")} tone={r.repeats ? "text-bad" : "text-good"} /><Stat label="Refused" value={r.refused.toLocaleString("en-IN")} tone={r.refused ? "text-warn" : ""} /></dl>
      <div className="mt-4"><Note tone={r.repeats ? "border-bad" : "border-good"}>{r.repeats ? `${r.repeats.toLocaleString("en-IN")} IDs were handed out twice. Two different records now share a key.` : r.refused ? "Every ID issued is unique. The cost was turning some requests away." : "Every ID issued so far is unique."}</Note></div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <section><h3 className="font-medium">Newest IDs</h3><ul className="mt-2 space-y-1 text-sm">{r.ids.map((x, i) => <li key={i} className="flex flex-wrap justify-between gap-x-3 border-b border-line py-1"><span className="font-mono text-[13px]">{x.id}</span><span className={x.repeat ? "text-bad" : "text-soft"}>+{x.ms - EPOCH_MS} ms, no. {x.seq}{x.repeat && ", repeat"}</span></li>)}</ul></section>
        <section><h3 className="font-medium">Events, newest first</h3><ul className="mt-2 space-y-1 text-sm">{r.log.slice(0, 7).map((l, i) => <li key={r.log.length - i} className={i ? "text-soft" : ""}>{l}</li>)}</ul></section>
      </div>
      <p className="mt-4 text-sm text-soft">Real 64-bit arithmetic in your browser. The clock is simulated so you can move it.</p>
    </div>
  );
}

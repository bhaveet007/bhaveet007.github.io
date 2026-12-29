"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useState } from "react";
import { create, lag, owners, publish, replay, setConsumer, tick, TOPICS } from "@/simulations/kafka.ts";
import { Choice, Stat, useClock } from "../ui";
const KEYS = ["ASHA", "RAVI", "MEERA", "KABIR", "ZOYA", "ARJUN"];
const STAGES = ["Payment initiated", "Payment validated", "Ledger updated", "Customer notified"];
export function Kafka() {
  const [c, setC] = useState(() => publish(create(), 0, [...KEYS, ...KEYS])), [t, setT] = useState(0), [on, setOn] = useState(true), [n, setN] = useState(0);
  const ref = useClock<HTMLDivElement>(on, 1000, () => setC(tick));
  const own = owners(c.consumers[t]);
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <ol className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Payment flow">{STAGES.map((s, i) => <li key={s} className="well"><span className="block font-medium">{s}</span><span className="text-sm tabular-nums text-soft">{i < 3 ? `${c.logs[i].reduce((a, l) => a + l.length, 0)} events, ${lag(c, i)} waiting` : `${c.notified} sent`}</span></li>)}</ol>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><Choice label="Topic" value={TOPICS[t]} options={TOPICS.map((x) => ({ id: x, label: x }))} onChange={(v) => setT(TOPICS.indexOf(v))} />
        <div className="flex gap-2"><button type="button" className="btn" onClick={() => setOn(!on)}>{on ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on ? "Pause time" : "Resume time"}</button><button type="button" className="btn" onClick={() => { setC(create()); setOn(true); }}><RotateCcw size={16} aria-hidden />Reset</button></div></div>
      <div className="mt-4 space-y-3">{c.logs[t].map((log, p) => { const done = c.committed[t][p], from = Math.max(0, Math.min(done - 2, log.length - 9)); return (
        <div key={p} className="well grid items-center gap-3 sm:grid-cols-[7rem_1fr_9rem]"><div><span className="font-medium">Partition {p}</span><span className="block text-[13px] tabular-nums text-soft">offset {done}, lag {log.length - done}</span></div>
          <ol className="flex min-h-12 gap-1.5 overflow-hidden" aria-label={`Partition ${p} events`}><AnimatePresence initial={false} mode="popLayout">{log.slice(from, from + 9).map((m, i) => { const read = from + i < done; return <motion.li key={`${p}-${from + i}`} layout initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className={`w-16 shrink-0 rounded-md border px-2 py-1 font-mono text-[12px] leading-tight ${m.poison ? "border-bad text-bad" : read ? "border-line text-soft" : "border-accent bg-accent/15"}`}>#{m.id}<span className="block truncate">{m.poison ? "invalid" : m.key}</span></motion.li>; })}</AnimatePresence></ol>
          <span className="text-sm">{own[p] === null ? <span className="text-bad">No consumer</span> : <>Consumer {own[p]! + 1}{c.consumers[t][own[p]!] === "paused" && <span className="text-warn"> (paused)</span>}</>}</span></div>); })}</div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div><h3 className="font-medium">Producer</h3><div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="btn btn-main" onClick={() => { setC(publish(c, t, [KEYS[n % 6]])); setN(n + 1); }}>Publish an event</button><button type="button" className="btn" onClick={() => setC(publish(c, t, [...KEYS, ...KEYS]))}>Publish 12</button>
          <button type="button" className="btn" onClick={() => setC(publish(c, t, ["BAD"], true))}>Publish an invalid one</button><button type="button" className="btn" onClick={() => setC(replay(c, t))}>Replay topic</button></div></div>
        <div><h3 className="font-medium">Consumer group for {TOPICS[t]}</h3><ul className="mt-2 space-y-2">{c.consumers[t].map((s, i) => <li key={i} className="flex flex-wrap items-center gap-2"><span className="w-full text-sm sm:w-44">Consumer {i + 1}: <span className={{ up: "text-good", paused: "text-warn", down: "text-bad" }[s]}>{{ up: "running", paused: "paused", down: "crashed" }[s]}</span></span>
          {s === "up" ? <><button type="button" className="btn" aria-label={`Pause consumer ${i + 1}`} onClick={() => setC(setConsumer(c, t, i, "paused"))}>Pause</button><button type="button" className="btn" aria-label={`Crash consumer ${i + 1}`} onClick={() => setC(setConsumer(c, t, i, "down"))}>Crash</button></> : <button type="button" className="btn" aria-label={`Resume consumer ${i + 1}`} onClick={() => setC(setConsumer(c, t, i, "up"))}>{s === "paused" ? "Resume" : "Restart"}</button>}</li>)}</ul></div></div>
      <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-[auto_1fr]"><dl className="grid grid-cols-3 gap-6"><Stat label="Lag here" value={lag(c, t)} /><Stat label="Repeats skipped" value={c.duplicates} /><Stat label="Dead letters" value={c.dlq.length} tone={c.dlq.length ? "text-warn" : ""} /></dl>
        <div role="log" aria-label="Recent activity" className="min-h-28 text-sm"><ul className="space-y-1">{c.events.slice(0, 4).map((e, i) => <li key={i + e} className={i ? "text-soft" : ""}>{e}</li>)}</ul></div></div>
      <p className="mt-4 text-sm text-soft">Runs entirely in your browser. No real broker is involved.</p>
    </div>
  );
}

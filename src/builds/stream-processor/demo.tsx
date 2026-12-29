"use client";
import { Pause, Play, RotateCcw, StepForward, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { Choice, Slider, Stat, useClock, useStill } from "@/components/ui";
import { act, channel, DEFAULTS, finished, lag, rerun, SPEED, step, type Action, type Config, type State, type Task } from "./engine";
import { TimeChart } from "./chart";
import { compare, dots, LIMIT, type Compared } from "./view";

type Run = { seed: number; config: Config; history: { at: number; action: Action }[]; s: State };
const STORY: Run["history"] = [{ at: 74, action: { type: "hold", part: 1, on: true } }, { at: 98, action: { type: "hold", part: 1, on: false } }, { at: 103, action: { type: "crash" } }];
const start = (seed: number, config: Config, history: Run["history"], until: number): Run => ({ seed, config, history, s: rerun(seed, config, history, until) });
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const HOT = "ZOYA";

export default function StreamProcessor() {
  const [run, setRun] = useState(() => start(11, DEFAULTS, STORY, 112)), still = useStill(), [wanted, setWanted] = useState<boolean | null>(null);
  const { s, config } = run, over = finished(s), on = (wanted ?? !still) && !over;
  const ref = useClock<HTMLDivElement>(on, 700, () => setRun((r) => (finished(r.s) ? r : { ...r, s: step(r.s) })));
  const doIt = (action: Action) => setRun((r) => { const next = structuredClone(r.s); act(next, action); return { ...r, history: [...r.history, { at: r.s.now, action }], s: next }; });
  /** Replays the same traffic and the same faults, so any difference on screen comes from the setting. */
  const change = (part: Partial<Config>) => setRun((r) => start(r.seed, { ...r.config, ...part }, r.history, r.s.now));
  const { lines, flags } = useMemo(() => compare(s), [s]), counted = Object.values(s.store.rows).length;
  const doubled = Object.values(s.store.matches).filter((n) => n > 1).length, aside = Object.values(s.store.late).filter((l) => l.stage === "count").length;
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-medium tabular-nums">{over ? "Every window is final" : `Clock ${s.now} s`}<span className="block text-sm font-normal text-soft">{s.down ? `Restarting after a crash, ${s.down} s left` : over ? "The traffic has stopped and everything is published." : `Checkpoint ${s.saved?.id ?? "none"} saved at ${s.saved?.at ?? 0} s`}</span></p>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={over} onClick={() => setWanted(!on)}>{on ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on ? "Pause" : "Run"}</button>
          <button type="button" className="btn" disabled={over} onClick={() => { setWanted(false); setRun((r) => ({ ...r, s: step(r.s) })); }}><StepForward size={16} aria-hidden />One second</button>
          <button type="button" className="btn" onClick={() => { setRun((r) => start(r.seed + 1, r.config, [], 24)); setWanted(null); }}><RotateCcw size={16} aria-hidden />New run</button></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Cause trouble">
        <button type="button" className="btn btn-main" disabled={s.down > 0 || over} onClick={() => doIt({ type: "crash" })}><Zap size={16} aria-hidden />Crash a worker</button>
        {[0, 1, 2].map((p) => <button key={p} type="button" className="btn" disabled={s.now >= config.until} aria-pressed={s.traffic.held[p]} onClick={() => doIt({ type: "hold", part: p, on: !s.traffic.held[p] })}>{s.traffic.held[p] ? "Reconnect" : "Cut off"} partition {p}</button>)}
        <button type="button" className="btn" disabled={s.now >= config.until} aria-pressed={!!s.traffic.hot} onClick={() => doIt({ type: "hot", key: s.traffic.hot ? null : HOT })}>{s.traffic.hot ? `Calm card ${HOT}` : `Make card ${HOT} hot`}</button>
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <TimeChart s={s} />
        <section aria-label="Published against true totals" className="min-w-0">
          <h3 className="font-medium">Published against the true answer</h3>
          <p className="text-sm text-soft">The true answer is recounted from every payment made, with no clocks involved.</p>
          <ul className="mt-3 space-y-3">{lines.slice(0, 6).map((l) => <Line key={l.id} l={l} max={Math.max(...lines.slice(0, 6).flatMap((x) => [x.truth, x.got]))} />)}</ul>
          {!lines.length && <p className="mt-3 text-sm">No window has been published yet.</p>}
        </section>
      </div>
      <Pipeline s={s} />
      <div className="mt-6 grid gap-6 border-t border-line pt-5 md:grid-cols-2">
        <div className="space-y-4">
          <div><h3 className="mb-2 font-medium">Window</h3><Choice label="Window type" value={config.windows.kind} options={[{ id: "tumbling", label: "Fixed 20 s" }, { id: "sliding", label: "Sliding 20 s, every 10 s" }, { id: "session", label: "Session, 6 s gap" }]} onChange={(kind) => change({ windows: { kind, size: kind === "session" ? 6 : 20, slide: 10 } })} /></div>
          <Slider label="Accept late payments for" value={config.lateness} min={0} max={60} step={5} unit=" s" onChange={(lateness) => change({ lateness })} />
          <Slider label="Watermark waits for disorder of" value={config.disorder} min={0} max={20} unit=" s" onChange={(disorder) => change({ disorder })} />
        </div>
        <div className="space-y-4">
          <div><h3 className="mb-2 font-medium">Publishing</h3><Choice label="Publishing" value={config.sink} options={[{ id: "once", label: "With each checkpoint" }, { id: "atLeastOnce", label: "Straight away" }]} onChange={(sink) => change({ sink })} /><p className="mt-1 text-sm text-soft">{config.sink === "once" ? "Results appear when a checkpoint completes, in one transaction. A crash cannot publish them twice." : "Results appear sooner. After a crash, replayed results are added again."}</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" className="btn" aria-pressed={config.split} onClick={() => change({ split: !config.split })}>Split hot cards: {config.split ? "on" : "off"}</button><button type="button" className="btn" aria-pressed={config.idleAfter > 0} onClick={() => change({ idleAfter: config.idleAfter ? 0 : DEFAULTS.idleAfter })}>Skip silent partitions: {config.idleAfter ? "on" : "off"}</button></div>
          <p className="text-sm text-soft">Changing a setting replays the same payments and the same faults up to this second.</p>
        </div>
      </div>
      <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-2">
        <div><dl className="grid grid-cols-2 gap-4 sm:grid-cols-3"><Stat label="Repeats ignored" value={s.seen.repeats} /><Stat label="Set aside, too late" value={aside} tone={aside ? "text-bad" : ""} /><Stat label="Entries read again" value={s.seen.reread} /><Stat label="Right fraud flags" value={flags.right} /><Stat label="Wrong or missed" value={`${flags.wrong} / ${flags.missed}`} tone={flags.wrong + flags.missed ? "text-bad" : ""} /><Stat label="Lost-card alerts" value={Object.keys(s.store.matches).length} /></dl>
          <p className="mt-3 text-sm text-soft">A card is flagged when it spends over {rupees(LIMIT)} in one window. A lost-card alert joins two streams: a payment within {config.joinWithin} s of a loss report.{doubled ? ` ${doubled} alerts were sent more than once.` : ""}</p></div>
        <div role="log" aria-label="Recent activity" className="min-h-28 text-sm"><h3 className="mb-1 text-base font-medium">What happened</h3><ul className="space-y-1">{s.seen.log.slice(0, 4).map((e, i) => <li key={i + e} className={i ? "text-soft" : ""}>{e}</li>)}</ul></div>
      </div>
      <details className="mt-4 text-sm"><summary className="py-2 font-medium">Latest arrivals as a table</summary><div className="overflow-x-auto"><table className="w-full text-left tabular-nums"><thead className="text-soft"><tr><th className="pr-3">Card</th><th className="pr-3">Amount</th><th className="pr-3">Happened</th><th className="pr-3">Arrived</th><th>Result</th></tr></thead><tbody>{dots(s, s.now - 30).sort((a, b) => b.at - a.at || b.id - a.id).slice(0, 12).map((d) => <tr key={`${d.id}-${d.at}-${d.look}`}><td className="pr-3">{d.key}</td><td className="pr-3">{rupees(d.amount)}</td><td className="pr-3">{d.time.toFixed(1)} s</td><td className="pr-3">{d.at} s</td><td>{d.look}</td></tr>)}</tbody></table></div></details>
      <p className="mt-3 text-sm text-soft">The payments are invented. The whole pipeline, with {counted} published totals so far, runs in this tab. Partitions, workers and storage are simulated in memory.</p>
    </div>
  );
}

function Line({ l, max }: { l: Compared; max: number }) {
  const why = [l.twice && `${rupees(l.twice)} counted twice`, l.missing && `${rupees(l.missing)} not published yet`, l.late && `${rupees(l.late)} set aside as too late`].filter(Boolean).join(", ");
  return (
    <li className="text-sm">
      <div className="flex flex-wrap justify-between gap-x-3 tabular-nums"><span className="font-medium">{l.label}</span><span>{rupees(l.got)} <span className="text-soft">of {rupees(l.truth)}</span></span></div>
      <div className="relative mt-1 h-3 rounded bg-raised" aria-hidden><div className={`h-3 rounded ${l.twice ? "bg-bad" : why ? "bg-warn" : "bg-good"}`} style={{ width: `${(l.got / max) * 100}%` }} /><div className="absolute -top-0.5 h-4 w-0.5 bg-ink" style={{ left: `calc(${(l.truth / max) * 100}% - 2px)` }} /></div>
      <p className={`mt-0.5 ${why ? "" : "text-soft"}`}>{why || "Exact"}</p>
    </li>
  );
}

const NAMES: Record<string, string> = { count0: "Counter 1", count1: "Counter 2", count2: "Counter 3", total0: "Totals 1", total1: "Totals 2", join0: "Matcher 1", join1: "Matcher 2" };
function Pipeline({ s }: { s: State }) {
  const waiting = (t: Task) => t.inputs.reduce((n, i) => n + s.channels[channel(i, t.id)].length, 0), sink = s.tasks.sink.op;
  const box = (id: string) => { const t = s.tasks[id], n = waiting(t), room = t.inputs.length * s.config.buffer, most = Math.max(...t.inputs.map((i) => s.channels[channel(i, id)].length)), full = most >= s.config.buffer; return (
    <li key={id} className={`rounded-md border px-3 py-2 ${full ? "border-bad" : "border-line"}`}><span className="flex justify-between gap-2"><span>{NAMES[id]}</span><span className="tabular-nums text-soft">{t.busy}/{SPEED[t.op.role]} per s</span></span>
      <span className="mt-1 block h-1.5 rounded bg-raised" aria-hidden><span className={`block h-1.5 rounded ${full ? "bg-bad" : "bg-accent"}`} style={{ width: `${(n / room) * 100}%` }} /></span><span className="text-[13px] text-soft">{s.down ? "restarting" : full ? "a buffer is full, senders wait" : `${n} waiting in buffers`}</span></li>); };
  return (
    <section aria-label="Pipeline" className="mt-6 border-t border-line pt-5 text-sm">
      <h3 className="mb-3 text-base font-medium">Inside the pipeline</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div><p className="label mb-2">1. Read the logs</p><ul className="space-y-2">{s.logs.map((log, p) => { const behind = lag(s, p), out = s.traffic.pending.filter((e) => e.ev.part === p && e.at <= s.now).length, op = s.tasks[`source${p}`].op; return (
          <li key={p} className={`rounded-md border px-3 py-2 ${behind > 20 ? "border-bad" : s.traffic.held[p] ? "border-warn" : "border-line"}`}><span className="flex justify-between gap-2"><span>{p < 3 ? `Partition ${p}` : "Loss reports"}</span><span className="tabular-nums">lag {behind}</span></span><span className="text-[13px] tabular-nums text-soft">{s.traffic.held[p] ? `cut off, ${out} held outside` : op.role === "source" && op.idle ? "silent, not waited for" : `${log.length} entries`}</span></li>); })}</ul></div>
        <div><p className="label mb-2">2. Count per card</p><ul className="space-y-2">{["count0", "count1", "count2"].map(box)}</ul></div>
        <div><p className="label mb-2">3. Add up and match</p><ul className="space-y-2">{["total0", "total1", "join0", "join1"].map(box)}</ul></div>
        <div><p className="label mb-2">4. Publish</p><div className="space-y-2 rounded-md border border-line px-3 py-2 tabular-nums"><p>{Object.keys(s.store.rows).length} totals published</p><p>{s.config.sink === "once" ? `${sink.role === "sink" ? sink.tx.length : 0} changes held for checkpoint ${s.nextCheckpoint}` : "Nothing held back"}</p><p className="text-soft">Last checkpoint: {s.saved ? `${s.saved.id}, ${s.now - s.saved.at} s ago` : "none yet"}</p></div></div>
      </div>
    </section>
  );
}

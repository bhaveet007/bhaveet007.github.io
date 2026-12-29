"use client";
import { Pause, Play, RotateCcw, Zap } from "lucide-react";
import { useReducer, useState, type ReactNode } from "react";
import { Choice, Note, Slider, useClock, useStill } from "@/components/ui";
import { Charts } from "./charts.tsx";
import { ALL, createSim, injectSlowdown, isSlow, NONE, protect, recent, run, type Count, type Protections, type Sim } from "./engine.ts";
import { Flow } from "./flow.tsx";

const END = 180_000, SLOW_MS = 10_000;
type Pair = { plain: Sim; safe: Sim; seed: number };
/** Two simulations with the same seed: the same users arrive at the same moments and ask for the same things. */
const pair = (seed: number, on: Protections, rate = 140): Pair => ({ seed, plain: createSim(seed, NONE, { rate }), safe: createSim(seed, on, { rate }) });
const both = (p: Pair, fn: (s: Sim) => void) => { fn(p.plain); fn(p.safe); return p; };
/** The page opens a few seconds after a slowdown has ended, when the two sides have already gone separate ways. */
const opening = () => both(pair(4, ALL), (s) => { run(s, 12_000); injectSlowdown(s, SLOW_MS); run(s, 25_000); });
type Flag = { [K in keyof Protections]: Protections[K] extends boolean ? K : never }[keyof Protections];
const FLAGS: { id: Flag; name: string; what: string; count: Count; unit: string }[] = [
  { id: "budget", name: "Retry budget", what: "Retries may add 10% to traffic, no more", count: "retryDenied", unit: "retries refused" },
  { id: "bounded", name: "Bounded queues", what: "A full queue says no at once", count: "full", unit: "turned away" },
  { id: "deadline", name: "Deadlines", what: "Drop work the client has given up on", count: "expired", unit: "dropped" },
  { id: "shed", name: "Load shedding", what: "If waits stay high, browsing goes before checkout", count: "shed", unit: "shed" },
  { id: "bulkhead", name: "Bulkheads", what: "Browsing may hold only half the workers", count: "useful", unit: "answers in time" },
  { id: "breaker", name: "Circuit breaker", what: "Stop calling a dependency that is failing", count: "shortCircuit", unit: "calls skipped" },
  { id: "hedge", name: "Hedged calls", what: "Send a second copy of a slow call, up to 5%", count: "hedges", unit: "sent" },
  { id: "fallback", name: "Stale fallback", what: "Browse from saved copies when fresh data fails", count: "stale", unit: "served" },
];
const pct = (n: number) => `${Math.round(n * 100)}%`;

export default function OverloadControl() {
  const [p, setP] = useState(opening), [, draw] = useReducer((n: number) => n + 1, 0);
  const [on, setOn] = useState(true), [speed, setSpeed] = useState<"1" | "3">("1"), [rate, setRate] = useState(140), still = useStill();
  const over = p.plain.now >= END, step = still ? 500 : 50;
  const ref = useClock<HTMLDivElement>(on && !over, step, () => { both(p, (s) => run(s, s.now + step * +speed)); draw(); });
  const set = (c: Partial<Protections>) => { protect(p.safe, c); draw(); };
  const restart = (seed: number) => { setP(both(pair(seed, p.safe.on, rate), (s) => run(s, 5000))); setOn(true); };
  const a = recent(p.plain), b = recent(p.safe), slow = isSlow(p.plain), had = p.plain.slow;
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-main" disabled={slow || over} onClick={() => { both(p, (s) => injectSlowdown(s, SLOW_MS)); setOn(true); draw(); }}><Zap size={16} aria-hidden />{slow ? "Recommendations is slow" : "Slow recommendations for 10 s"}</button>
        <button type="button" className="btn" disabled={over} onClick={() => setOn(!on)}>{on ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on ? "Pause" : "Resume"}</button>
        <button type="button" className="btn" onClick={() => restart(p.seed)}><RotateCcw size={16} aria-hidden />Restart both, calm</button>
        <button type="button" className="btn" onClick={() => restart(p.seed + 1)}>Different users</button>
        <Choice label="Speed" value={speed} options={[{ id: "1", label: "1x" }, { id: "3", label: "3x" }]} onChange={setSpeed} />
        <span className="ml-auto text-sm tabular-nums text-soft">{(p.plain.now / 1000).toFixed(0)} s of {END / 1000}, seed {p.seed}</span>
      </div>
      <div className="mt-5"><Note tone={a.success < 0.5 || b.success < 0.5 ? "border-bad" : "border-good"}>{over ? "This run has ended. Restart to go again." : explain(a.success, b.success, slow, had ? Math.floor((p.plain.now - had.to) / 5000) * 5 : null, a.wasted)}</Note></div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <Side title="Protections off" sub="Clients retry three times, 100 ms apart" ok={a.success}><Flow sim={p.plain} still={still} title="Protections off" /></Side>
        <Side title="Your settings" sub="Same users, same moments, your protections" ok={b.success}><Flow sim={p.safe} still={still} title="Your settings" /></Side>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
        <li><i className="mr-2 inline-block size-2.5 rounded-full bg-data" />Checkout</li><li><i className="mr-2 inline-block size-2.5 rounded-full bg-traffic" />Browsing</li><li><i className="mr-2 inline-block size-2.5 rounded-full border-2 border-soft" />Waiting, but the client has left</li><li><span className="mr-2 border border-bad px-1 text-[11px] text-bad">x</span>Worker busy for a client that has left</li>
      </ul>

      <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-[1fr_20rem]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">Your settings</h3><div className="flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => set(ALL)}>All on</button><button type="button" className="btn" onClick={() => set(NONE)}>All off</button><button type="button" className="btn" onClick={() => set({ ...NONE, retry: "jitter" })}>Backoff only</button></div></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{FLAGS.map((f) => { const is = p.safe.on[f.id]; return (
            <button key={f.id} type="button" role="switch" aria-checked={is} onClick={() => set({ [f.id]: !is })} className={`flex min-h-16 items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:border-accent ${is ? "border-accent bg-accent/10" : "border-line bg-bg"}`}>
              <span aria-hidden className={`mt-1 flex h-5 w-9 shrink-0 rounded-full border p-0.5 ${is ? "justify-end border-accent bg-accent" : "border-soft"}`}><span className={`size-3.5 rounded-full ${is ? "bg-bg" : "bg-soft"}`} /></span>
              <span className="min-w-0 text-sm"><span className="font-medium">{f.name}</span><span className="text-soft"> {is ? "on" : "off"}</span><span className="block text-soft">{f.what}</span><span className="block tabular-nums">{p.safe.counts[f.count].toLocaleString("en-GB")} {f.unit}</span></span></button>); })}</div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><p className="mb-2 text-sm text-soft">When a try fails, clients</p><Choice label="Retry policy" value={p.safe.on.retry} options={[{ id: "none", label: "Stop" }, { id: "fixed", label: "Retry in 100 ms" }, { id: "jitter", label: "Back off with jitter" }]} onChange={(retry) => set({ retry })} /></div>
            <div><p className="mb-2 text-sm text-soft">Rate limit of 200/s at three gateways</p><Choice label="Rate limit" value={p.safe.on.limit} options={[{ id: "off", label: "Off" }, { id: "node", label: "Split evenly" }, { id: "shared", label: "Shared, leased" }]} onChange={(limit) => set({ limit })} /><p className="mt-2 text-sm tabular-nums text-soft">{p.safe.counts.limited.toLocaleString("en-GB")} refused. One gateway gets 60% of traffic.</p></div>
          </div>
          <div className="mt-4 max-w-sm"><Slider label="New users per second, both sides" value={rate} min={60} max={220} step={10} onChange={(n) => { setRate(n); both(p, (s) => { s.cfg.rate = n; }); }} /></div>
        </div>
        <div>
          <table className="w-full text-sm tabular-nums"><caption className="pb-2 text-left font-medium">Last 3 seconds</caption><thead className="text-soft"><tr><th /><th className="px-2 pb-1 text-right font-normal">Off</th><th className="pb-1 text-right font-normal">Yours</th></tr></thead><tbody>
            <Row name="Answered within 1 s" a={pct(a.success)} b={pct(b.success)} /><Row name="Checkout only" a={pct(a.checkout)} b={pct(b.checkout)} /><Row name="Tries per second" a={a.attempts.toFixed(0)} b={b.attempts.toFixed(0)} /><Row name="Work for clients who left" a={pct(a.wasted)} b={pct(b.wasted)} /><Row name="Page alert" a={alarm(p.plain, "Page")} b={alarm(p.safe, "Page")} /><Row name="Ticket alert" a={alarm(p.plain, "Ticket")} b={alarm(p.safe, "Ticket")} /></tbody></table>
          <h3 className="mt-5 text-sm font-medium">Events, your settings</h3>
          <ul className="mt-2 min-h-32 space-y-1 text-sm">{p.safe.log.slice(-6).reverse().map((e, i) => <li key={`${e.t}-${i}`} className="flex gap-2"><span className="w-12 shrink-0 tabular-nums text-soft">{(e.t / 1000).toFixed(1)} s</span><span className={{ good: "text-good", bad: "text-bad", warn: "text-warn" }[e.tone]}>{e.text}</span></li>)}{!p.safe.log.length && <li className="text-soft">Nothing yet.</li>}</ul>
        </div>
      </div>
      <Charts plain={p.plain} safe={p.safe} count={p.plain.samples.length} />
      <p className="mt-4 text-sm text-soft">Both systems are simulated in your browser, event by event. No real servers are involved.</p>
    </div>
  );
}
const alarm = (s: Sim, name: string) => (s.alerts[name] ? <span className="text-bad">firing</span> : <span className="text-good">quiet</span>);
const Row = ({ name, a, b }: { name: string; a: ReactNode; b: ReactNode }) => <tr className="border-t border-line"><th scope="row" className="py-1.5 text-left font-normal text-soft">{name}</th><td className="px-2 text-right">{a}</td><td className="text-right font-medium">{b}</td></tr>;
const Side = ({ title, sub, ok, children }: { title: string; sub: string; ok: number; children: ReactNode }) => (
  <section className="well min-w-0" aria-label={title}><div className="mb-2 flex items-start justify-between gap-3"><div><h3 className="font-medium">{title}</h3><p className="text-[13px] text-soft">{sub}</p></div><span className={`shrink-0 text-sm font-medium ${ok > 0.95 ? "text-good" : ok > 0.5 ? "text-warn" : "text-bad"}`}>{ok > 0.95 ? "Healthy" : ok > 0.5 ? "Degraded" : "Down"}</span></div>{children}</section>
);
function explain(off: number, yours: number, slow: boolean, since: number | null, wasted: number): string {
  if (!slow && off > 0.95 && yours <= 0.95) return "Your side is turning users away that the other side can serve. Protection set too tight costs you good requests, so check the rate limit and the traffic.";
  if (slow) return `Recommendations is slow. Checkout never calls it, but both need the same workers. ${off < 0.5 ? "With protections off, every worker is now stuck waiting." : ""}`;
  if (since === null) return off > 0.95 ? "Both sides are healthy. Slow down recommendations and watch the queues." : "Users are failing without any fault. The traffic itself is too high.";
  const ago = since < 5 ? "just now" : `over ${since} seconds ago`;
  if (off < 0.5 && yours > 0.95) return `The slowdown ended ${ago}, and the side with no protections is still down. Retries keep its queues full, so ${pct(wasted)} of its work is for clients that have already left. Your side is healthy.`;
  if (off < 0.5 && yours < 0.5) return `The slowdown ended ${ago}, and both sides are still down. Switch on load shedding and yours comes back in a few seconds. A retry budget alone is too late, because the queue is already long.`;
  if (off < 0.5) return `The slowdown ended ${ago}. Your side is part way back, and the other is still down.`;
  return `The slowdown ended ${ago} and both sides are answering. Try more traffic, then slow it again.`;
}

"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Choice, Motion, Note, Slider, Stat, useClock, useStill } from "@/components/ui";
import { format } from "../ledger/money.ts";
import { chargesFor, crash, create, done, doubleCharged, forge, pay, refund, step, tune, type Mode, type Payment, type State, type Switch } from "./engine.ts";
import { roll, type Settings } from "./providers.ts";
import { FINE, reconcile, refundExtras, type Report, type Verdict } from "./reconcile.ts";

const SEED = 25, TICK = 200, SPEED = 2, LIMIT = 120, rupees = (n: number) => format(n, "INR");
type Pair = Record<Mode, Switch>;
const both = (p: Pair, f: (s: Switch) => Switch): Pair => ({ careful: f(p.careful), naive: f(p.naive) });
const add = (s: Switch) => pay(s, 100 * (99 + Math.floor(roll(SEED, "amount", s.payments.length) * 2400)));
function start(): Pair {
  let p: Pair = { careful: create(SEED, "careful"), naive: create(SEED, "naive") };
  p = both(p, (s) => tune(tune(tune(s, "north", { losing: 45, latency: 700 }), "harbor", { losing: 20, failing: 15, latency: 500 }), "kite", { losing: 10, failing: 5, latency: 1000 }));
  for (let i = 0; i < 18; i++) p = both(p, (s) => step(add(s), 700));
  return p;
}
const LANES: { name: string; hint: string; naive?: string; states: State[]; line: string }[] = [
  { name: "In flight", hint: "sent, or waiting to retry", states: ["created", "processing"], line: "bg-accent" },
  { name: "Unknown", hint: "may have worked, being checked", states: ["unknown"], naive: "this switch has no such state", line: "bg-warn" },
  { name: "Needs review", hint: "provider will not answer", states: ["review"], naive: "this switch never asks", line: "bg-bad" },
  { name: "Succeeded", hint: "charged once", states: ["succeeded"], naive: "believed to be charged once", line: "bg-good" },
  { name: "Failed", hint: "not charged", states: ["failed"], naive: "believed to be uncharged", line: "bg-soft" },
  { name: "Refunds", hint: "sending or done", states: ["refunding", "refunded"], line: "bg-accent2" },
];
const MEANING: Record<Verdict, string> = {
  matched: "Same in both books", "settled by file": "We were unsure. The file proves the charge", "next file": "Happened after the cut-off", "amount differs": "The file shows another amount", "repeated row": "Listed twice in the file", "missing from file": "We have it, the file does not",
  "charged twice": "The customer paid again for the same payment", "charged but marked failed": "The customer paid and was told it failed", "not in our books": "The provider has a charge we never asked for",
};
/** The customer paid something the switch does not know about. */
const misled = (s: Switch, p: Payment) => chargesFor(s, p.id).length > (p.state === "failed" ? 0 : 1);
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** Attempts drawn over time, with the moment the money really moved, which the switch cannot see directly. */
function Timeline({ s, p }: { s: Switch; p: Payment }) {
  const real = s.providers.flatMap((x) => x.charges.filter((c) => c.payment === p.id)), taken = chargesFor(s, p.id).length;
  const end = Math.max(p.createdAt + 3000, ...p.attempts.map((a) => a.settledAt ?? s.now), ...real.map((c) => c.at)), at = (t: number) => `${Math.min(100, Math.max(0, ((t - p.createdAt) / (end - p.createdAt)) * 100))}%`;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-semibold">{p.id}, {rupees(p.amount)}</h3><span className="text-sm">State: <b>{p.state}</b></span></div>
      <p className={`mt-1 text-sm ${taken > 1 || (taken && p.state === "failed") ? "font-semibold text-bad" : "text-soft"}`}>What the providers really did: {real.length === 0 ? "no charge" : `${real.length} charge${real.length > 1 ? "s" : ""}`}{real.some((c) => c.refund) && `, ${real.filter((c) => c.refund).length} refunded`}</p>
      <ol className="mt-4 space-y-3">{p.attempts.map((a) => { const c = real.find((x) => x.key === a.key), stop = a.settledAt ?? s.now, tone = a.state === "succeeded" ? "bg-good" : a.state === "failed" ? "bg-bad" : a.state === "unknown" ? "bg-warn" : "bg-accent"; return (
        <li key={a.key}><div className="flex flex-wrap justify-between gap-x-3 text-[13px]"><span>Attempt {a.n}, {s.providers.find((x) => x.id === a.provider)!.name}</span><span className="text-soft">{a.state === "failed" ? a.error : a.state}{a.via && a.via !== "reply" ? `, by ${a.via}` : ""}</span></div>
          <div className="relative mt-1 h-4 bg-raised"><span className={`absolute inset-y-0 min-w-1 ${tone}`} style={{ left: at(a.sentAt), right: `calc(100% - ${at(stop)})` }} />{c && <span className="absolute -inset-y-1 w-1 bg-ink" style={{ left: `min(${at(c.at)}, calc(100% - 4px))` }}><span className="sr-only">Money moved after {secs(c.at - p.createdAt)}</span></span>}</div></li>); })}</ol>
      <p className="mt-2 flex items-center gap-2 text-[13px] text-soft"><span className="inline-block h-4 w-1 bg-ink" aria-hidden />the moment money moved, over {secs(end - p.createdAt)}</p>
      <ol className="mt-4 max-h-72 space-y-1.5 overflow-y-auto border-t border-line pt-3 text-sm" tabIndex={0} aria-label="Payment history">{p.log.map((l, i) => <li key={i} className="grid grid-cols-[3.5rem_1fr] gap-2"><span className="tabular-nums text-soft">{secs(l.at - p.createdAt)}</span><span className={{ "": "", good: "text-good", warn: "text-warn", bad: "text-bad" }[l.tone]}>{l.text}</span></li>)}</ol>
    </div>
  );
}

export default function PaymentSwitchDemo() {
  const [pair, setPair] = useState(start), [mode, setMode] = useState<Mode>("careful"), [on, setOn] = useState(true), [traffic, setTraffic] = useState(true), [ticks, setTicks] = useState(0);
  const [picked, setPicked] = useState<string>(() => pair.careful.payments.find((p) => p.state === "unknown")?.id ?? "P001");
  const [spoiled, setSpoiled] = useState(false), [report, setReport] = useState<Report | null>(null), [say, setSay] = useState("");
  const still = useStill(), s = pair[mode], p = s.payments.find((x) => x.id === picked) ?? s.payments[0], full = s.payments.length >= LIMIT;
  const ref = useClock<HTMLDivElement>(on, TICK, () => { setTicks(ticks + 1); setPair((now) => both(now, (x) => step(traffic && !full && ticks % 5 === 0 ? add(x) : x, TICK * SPEED))); });
  const everywhere = (f: (x: Switch) => Switch, text: string) => { setPair(both(pair, f)); setSay(text); };
  const set = (id: string, change: Partial<Settings>) => setPair(both(pair, (x) => tune(x, id, change)));
  const close = () => { const r = reconcile(s, spoiled); setPair({ ...pair, [mode]: r.state }); setReport(r.report); const odd = r.report.findings.filter((f) => !FINE.includes(f.verdict)).length; setSay(odd ? `${r.report.findings.length} records compared. ${odd} need attention.` : `${r.report.findings.length} records compared. Everything is explained.`); };
  const groups = report ? (Object.keys(MEANING) as Verdict[]).map((v) => ({ v, list: report.findings.filter((f) => f.verdict === v) })).filter((g) => g.list.length) : [];
  const extras = report?.findings.filter((f) => f.verdict === "charged twice" || f.verdict === "charged but marked failed").reduce((sum, f) => sum + f.amount, 0) ?? 0;
  return (
    <Motion>
      <div ref={ref} className="panel min-w-0 p-3 sm:p-6">
        <div className="grid gap-3 md:grid-cols-2">{(["careful", "naive"] as const).map((m) => { const twice = doubleCharged(pair[m]), extra = twice.reduce((sum, x) => sum + x.amount * (chargesFor(pair[m], x.id).length - 1), 0); return (
          <button key={m} type="button" aria-pressed={m === mode} onClick={() => { setMode(m); setReport(null); setSay(""); }} className={`rounded-md border-2 p-4 text-left ${m === mode ? "border-ink bg-raised" : "border-line"}`}>
            <span className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{m === "careful" ? "Ask before retrying" : "Retry on timeout"}</span><span className="text-[13px] text-soft">{m === mode ? "Showing this one" : "Show this one"}</span></span>
            <span className={`mt-1 block text-lg font-semibold tabular-nums ${twice.length ? "text-bad" : "text-good"}`}>{twice.length} customer{twice.length === 1 ? "" : "s"} charged twice{extra ? `, ${rupees(extra)} extra` : ""}</span></button>); })}</div>
        <p className="mt-2 text-[13px] text-soft">Both switches get the same payments, the same providers and the same luck.</p>

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="btn btn-main" disabled={full} onClick={() => everywhere((x) => { for (let i = 0; i < 10 && x.payments.length < LIMIT; i++) x = add(x); return x; }, "Ten payments arrived at once.")}>Send 10 payments</button>
          <button type="button" className="btn" aria-pressed={traffic} onClick={() => setTraffic(!traffic)}>Steady traffic</button>
          <button type="button" className="btn" onClick={() => everywhere(crash, mode === "careful" ? "The switch lost its memory of every timer. The sweeper will find what was left hanging." : "The switch lost every timer. Without a sweeper, payments in flight stay there.")}>Crash the switch</button>
          <button type="button" className="btn" onClick={() => setOn(!on)}>{on ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on ? "Pause" : "Resume"}</button>
          <button type="button" className="btn" onClick={() => { setPair(start()); setReport(null); setSay(""); }}><RotateCcw size={16} aria-hidden />Reset</button></div>
        <div className="mt-4"><Note>{say || (full ? `Traffic stopped at ${LIMIT} payments. Reset to run again.` : mode === "careful" ? "A timeout moves a payment to unknown. It stays there until the provider, a webhook or the day-end file says what happened." : "A timeout counts as a failure here, so the payment goes straight to another provider. Sometimes the first one had already worked.")}</Note><p className="mt-2 truncate text-[13px] text-soft">Latest: {s.feed[0]?.text}</p></div>

        <section aria-label="Payments by state" className="mt-5 divide-y divide-line border-y border-line">{LANES.map((l) => { const list = s.payments.filter((x) => l.states.includes(x.state)).reverse(), show = [...list.filter((x) => misled(s, x)), ...list.filter((x) => !misled(s, x))].slice(0, 12); return (
          <div key={l.name} className="grid gap-2 py-3 md:grid-cols-[11rem_1fr]"><div className="flex gap-3"><span className={`w-1.5 shrink-0 ${l.line}`} aria-hidden /><div><span className="font-semibold">{l.name}</span> <span className="tabular-nums">{list.length}</span><span className="block text-[13px] leading-tight text-soft">{(mode === "naive" && l.naive) || l.hint}</span></div></div>
            <ul className="flex min-h-12 flex-wrap content-start gap-1.5"><AnimatePresence initial={false} mode="popLayout">{show.map((x) => { const paid = chargesFor(s, x.id).length, wrong = misled(s, x), a = x.attempts.at(-1); return (
              <motion.li key={x.id} layout={!still} layoutId={still ? undefined : `${mode}-${x.id}`} exit={{ opacity: 0 }}><button type="button" aria-pressed={x.id === p.id} onClick={() => setPicked(x.id)} className={`min-h-11 rounded-md border px-2 py-1 text-left font-mono text-[12px] leading-tight ${wrong ? "border-bad bg-bad/15 text-bad" : x.id === p.id ? "border-ink bg-raised" : "border-line"}`}>{x.id}<span className="block font-sans">{paid > 1 ? `charged ${paid} times` : wrong ? "charged anyway" : !done(x) && a ? s.providers.find((q) => q.id === a.provider)!.name : rupees(x.amount)}</span></button></motion.li>); })}</AnimatePresence>{list.length > show.length && <li className="self-center px-1 text-sm text-soft">and {list.length - show.length} more</li>}</ul></div>); })}</section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section aria-label="Selected payment" className="well min-w-0 p-4"><Timeline s={s} p={p} />
            <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn" disabled={p.state !== "succeeded"} onClick={() => { setPair({ ...pair, [mode]: refund(s, p.id) }); setSay(`Refund for ${p.id} requested.`); }}>Refund it</button>
              <button type="button" className="btn" disabled={mode === "naive"} onClick={() => { setPair({ ...pair, [mode]: forge(s, p.id) }); setSay(`A forged "succeeded" webhook for ${p.id} was rejected. Its signature does not match.`); }}>Send a forged webhook</button></div></section>
          <section aria-label="Providers" className="space-y-3">{s.providers.map((x) => { const b = x.breaker, open = b.state !== "closed"; return (
            <fieldset key={x.id} className="well min-w-0 p-4"><legend className="sr-only">{x.name}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2"><div><span className="font-semibold">{x.name}</span><span className={`block text-[13px] ${x.outage || open ? "text-bad" : "text-soft"}`}>{x.outage ? "Outage. " : ""}{open ? (s.now >= b.until ? "Ready for one trial payment" : "Traffic stopped") : `Health ${Math.round(x.health * 100)}%`}</span></div><button type="button" className="btn" aria-pressed={x.outage} onClick={() => set(x.id, { outage: !x.outage })}>{x.outage ? "End outage" : "Start outage"}</button></div>
              <div className="mt-2 grid gap-x-5 gap-y-1 sm:grid-cols-3"><Slider label="Delay" value={x.latency} min={200} max={4000} step={100} unit=" ms" onChange={(latency) => set(x.id, { latency })} /><Slider label="Busy" value={x.failing} min={0} max={80} step={5} unit="%" onChange={(failing) => set(x.id, { failing })} /><Slider label="Lost replies" value={x.losing} min={0} max={80} step={5} unit="%" onChange={(losing) => set(x.id, { losing })} /></div></fieldset>); })}</section>
        </div>

        {mode === "careful" && <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Repeated webhooks dropped" value={s.counts.repeated} /><Stat label="Late webhooks ignored" value={s.counts.late} /><Stat label="Forged webhooks rejected" value={s.counts.forged} /><Stat label="Rescued by the sweeper" value={s.counts.swept} /></dl>}

        <section aria-label="Reconciliation" className="mt-6 border-t border-line pt-5"><h3 className="font-semibold">Close the day</h3><p className="mt-1 max-w-[44rem] text-sm text-soft">Each provider sends a file of what it charged and refunded. Every row is matched against our own records.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" className="btn btn-main" onClick={close}>Reconcile now</button><Choice label="File quality" value={spoiled ? "bad" : "good"} options={[{ id: "good", label: "Clean files" }, { id: "bad", label: "Files with mistakes" }]} onChange={(v) => setSpoiled(v === "bad")} />
            {extras > 0 && <button type="button" className="btn" onClick={() => { const r = refundExtras(s, report!), again = reconcile(r.state, false); setPair({ ...pair, [mode]: r.state }); setReport(null); setSay(`${rupees(r.returned)} went back to customers. ${again.report.unexplained ? "" : "The refunds will appear in the next file."}`); }}>Return {rupees(extras)}</button>}</div>
          {report && <div className="mt-4"><div className="flex h-4 w-full overflow-hidden rounded-sm" aria-hidden>{groups.map((g) => <span key={g.v} className={`border-r-2 border-panel ${g.v === "matched" ? "bg-good" : FINE.includes(g.v) ? "bg-accent" : "bg-bad"}`} style={{ flexGrow: g.list.length }} />)}</div>
            <ul className="mt-3 divide-y divide-line">{groups.map(({ v, list }) => <li key={v} className="grid gap-x-4 py-2 text-sm sm:grid-cols-[13rem_1fr]"><span className={`font-medium ${v === "matched" ? "text-good" : FINE.includes(v) ? "text-accent" : "text-bad"}`}>{list.length} {v}</span><span className="min-w-0 text-soft">{MEANING[v]}{v !== "matched" && <span className="flex flex-wrap gap-x-3">{list.slice(0, 6).map((f, i) => <button key={i} type="button" className="min-h-8 font-mono text-[12px] text-ink underline underline-offset-4" onClick={() => f.payment && setPicked(f.payment)}>{f.key}{f.verdict === "amount differs" ? ` ${rupees(f.amount)}, ours ${rupees(f.ours!)}` : ""}</button>)}{list.length > 6 && <span className="self-center">and {list.length - 6} more</span>}</span>}</span></li>)}</ul>
            <p className={`mt-3 font-medium ${report.unexplained ? "text-bad" : "text-good"}`}>{rupees(report.unexplained)} unexplained</p></div>}
        </section>
        <p className="mt-5 text-sm text-soft">The routing, state machine, signatures and matching run in your browser. The providers, their files and the network are simulated, and all names are invented. No real payment is made.</p>
      </div>
    </Motion>
  );
}

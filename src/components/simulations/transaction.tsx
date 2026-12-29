"use client";
import { motion } from "framer-motion";
import { useState } from "react";
import { advance, ANOMALIES, create, LEVELS, over, total, type Balances } from "@/simulations/transaction.ts";
import { Choice, Note, useClock } from "../ui";
const SQL = ["BEGIN;", "UPDATE accounts SET balance = balance - 2000\n  WHERE account_id = 'A';", "UPDATE accounts SET balance = balance + 2000\n  WHERE account_id = 'B';", "COMMIT;"];
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const Side = ({ title, b, dim }: { title: string; b: Balances; dim?: boolean }) => (
  <div className={`well ${dim ? "border-dashed" : ""}`}><h3 className="text-sm text-soft">{title}</h3><dl className="mt-2 grid grid-cols-2 gap-4">{(["A", "B"] as const).map((k) => <div key={k}><dt className="text-sm">Account {k}</dt><dd><motion.span key={b[k]} initial={{ opacity: 0.2, y: -8 }} animate={{ opacity: 1, y: 0 }} className="block text-2xl font-semibold tabular-nums">{inr(b[k])}</motion.span></dd></div>)}</dl>
    <p className={`mt-3 text-sm tabular-nums ${total(b) === 15000 ? "text-soft" : "text-bad"}`}>Total {inr(total(b))}{total(b) !== 15000 && `, ${inr(15000 - total(b))} missing`}</p></div>
);
export function TransactionLab() {
  const [t, setT] = useState(() => create()), [playing, setPlaying] = useState(false), [level, setLevel] = useState(LEVELS[0].name);
  const ref = useClock<HTMLDivElement>(playing && !over(t), 1200, () => setT(advance));
  const l = LEVELS.find((x) => x.name === level)!, done = over(t);
  const reset = (useTx: boolean, fail: boolean) => { setT(create(useTx, fail)); setPlaying(false); };
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap gap-x-8 gap-y-4"><div><p className="label mb-2">Transaction</p><Choice label="Transaction" value={t.useTx ? "on" : "off"} options={[{ id: "on", label: "With" }, { id: "off", label: "Without" }]} onChange={(v) => reset(v === "on", t.fail)} /></div>
        <div><p className="label mb-2">Between the two updates</p><Choice label="Failure" value={t.fail ? "yes" : "no"} options={[{ id: "no", label: "Nothing goes wrong" }, { id: "yes", label: "An error occurs" }]} onChange={(v) => reset(t.useTx, v === "yes")} /></div></div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <ol className="well space-y-1 font-mono text-[13px] leading-6">{SQL.map((q, i) => { const skip = !t.useTx && (i === 0 || i === 3), failed = t.fail && t.step === 3 && i === 2; return <li key={i} className={`whitespace-pre-wrap rounded px-2 py-1 ${skip ? "text-soft line-through" : failed ? "bg-bad/20" : t.step === i + 1 ? "bg-accent2/25" : t.step > i ? "text-soft" : ""}`}>{q}{failed && <span className="block font-sans text-bad">Error before this ran</span>}</li>; })}</ol>
        <div className="space-y-3"><Side title="What everyone else sees" b={t.saved} /><Side title="Inside this session" b={t.pending} dim={t.status === "ready"} /></div></div>
      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1fr_auto]"><Note tone={{ ready: "border-line", running: "border-accent", committed: "border-good", "rolled back": "border-warn", corrupted: "border-bad" }[t.status]}>{t.note}</Note>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-main" onClick={() => { if (done) setT(create(t.useTx, t.fail)); setPlaying(done || !playing); }}>{done ? "Run again" : playing ? "Pause" : "Execute"}</button><button type="button" className="btn" disabled={done} onClick={() => { setPlaying(false); setT(advance(t)); }}>Step</button><button type="button" className="btn" onClick={() => reset(t.useTx, t.fail)}>Reset</button></div></div>
      <div className="mt-8 border-t border-line pt-6"><h3 className="font-medium">How much should transactions see of each other?</h3><div className="mt-3"><Choice label="Isolation level" value={level} options={LEVELS.map((x) => ({ id: x.name, label: x.name }))} onChange={setLevel} /></div>
        <p className="mt-4 max-w-[46rem]">{l.note}</p><ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{ANOMALIES.map((a, i) => <li key={a} className="well"><span className="block text-sm font-medium">{a}</span><span className={`text-sm ${l.allows[i] ? "text-warn" : "text-good"}`}>{l.allows[i] ? "Possible" : "Prevented"}</span></li>)}</ul>
        <p className="mt-3 text-sm text-soft">This is PostgreSQL&apos;s behaviour. In PostgreSQL, read uncommitted behaves like read committed.</p></div>
    </div>
  );
}

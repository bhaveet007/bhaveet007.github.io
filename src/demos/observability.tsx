"use client";
import { useState } from "react";
import { Note, Slider } from "@/components/ui";
import { evaluate, FAST, MINUTES, START } from "./shared-observability";

const PRESETS = [{ name: "Short blip", e: 3, m: 3 }, { name: "Outage", e: 5, m: 45 }, { name: "Slow burn", e: 0.8, m: 330 }];
const time = (t: number) => `${Math.floor(t / 60)}h ${String(t % 60).padStart(2, "0")}m`;
const LINES = [{ key: "m5", name: "Last 5 minutes", colour: "var(--color-accent)" }, { key: "h1", name: "Last hour", colour: "var(--color-traffic)" }] as const;

export default function BurnRate() {
  const [e, setE] = useState(5), [m, setM] = useState(45), [at, setAt] = useState(110);
  const r = evaluate(e, m), top = Math.max(20, ...r.m5, ...r.h1) * 1.08, y = (v: number) => 100 - (v / top) * 100;
  const path = (v: number[]) => v.map((b, t) => `${t ? "L" : "M"}${t},${y(b).toFixed(2)}`).join("");
  const pct = (t: number) => `${(t / MINUTES) * 100}%`, firing = r.rules.filter((x) => x.on.some((s) => at >= s.from && at < s.to)).map((x) => x.name);
  const [short, long, fast, slow] = r.rules.map((x) => x.on[0]), end = START + m;
  const verdict = fast
    ? `The fast pair pages ${fast.from - START + 1} minutes in and stops ${Math.max(0, fast.to - end)} minutes after recovery. The hour alone would keep ringing for ${long ? Math.max(0, long.to - end) : 0} minutes.`
    : slow ? `Errors are too low for the fast pair, but they last. The slow pair raises it after ${time(slow.from - START + 1)}.`
    : short ? "The 5-minute rule alone would wake someone for a problem that is already over. The pairs stay quiet." : "No pair fires. This incident used too little of the budget, or did not last long enough, to be worth a page.";
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-xl font-semibold">When should an error rate wake someone?</h2>
      <p className="mt-1 max-w-[44rem] text-soft">The target is 99.9% success over 30 days. Burn rate says how many times faster than allowed the error budget is being spent. Shape an incident and compare four alert rules.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Example incidents">{PRESETS.map((p) => <button key={p.name} type="button" className="btn" aria-pressed={p.e === e && p.m === m} onClick={() => { setE(p.e); setM(p.m); }}>{p.name}</button>)}</div>
      <div className="mt-4 grid gap-5 sm:grid-cols-2"><Slider label="Requests failing" value={e} min={0.2} max={10} step={0.1} unit="%" onChange={setE} /><Slider label="Incident length" value={m} min={1} max={360} unit=" min" onChange={setM} /></div>
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm">{LINES.map((l) => <span key={l.key} className="flex items-center gap-2"><span className="h-0.5 w-5" style={{ background: l.colour }} aria-hidden />{l.name}: <span className="tabular-nums">{r[l.key][at].toFixed(1)}×</span></span>)}<span className="text-soft">at {time(at)}</span></div>
      <div className="relative mt-3 h-48" onPointerMove={(ev) => { const b = ev.currentTarget.getBoundingClientRect(); setAt(Math.min(MINUTES - 1, Math.max(0, Math.floor(((ev.clientX - b.left) / b.width) * MINUTES)))); }}>
        <svg viewBox={`0 0 ${MINUTES} 100`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={`Burn rate over 12 hours. The incident runs from ${time(START)} to ${time(end)}.`}>
          <rect x={START} width={m} height="100" fill="var(--color-bad)" opacity="0.12" />
          <line x1="0" x2={MINUTES} y1="100" y2="100" stroke="var(--color-line)" vectorEffect="non-scaling-stroke" />
          <line x1="0" x2={MINUTES} y1={y(FAST)} y2={y(FAST)} stroke="var(--color-soft)" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
          {LINES.map((l) => <path key={l.key} d={path(r[l.key])} fill="none" stroke={l.colour} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
          <line x1={at} x2={at} y1="0" y2="100" stroke="var(--color-ink)" opacity="0.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="pointer-events-none absolute right-0 -translate-y-full text-[12px] text-soft" style={{ top: `${y(FAST)}%` }}>page above {FAST}×</span>
      </div>
      <Slider label="Look at minute" value={at} min={0} max={MINUTES - 1} onChange={setAt} />
      <ul className="mt-4 space-y-3" aria-label="Alert rules">{r.rules.map((x) => { const s = x.on[0]; return (
        <li key={x.id}><div className="flex flex-wrap justify-between gap-x-4 text-sm"><span><span className="font-medium">{x.name}</span> <span className="text-soft">{x.rule}</span></span><span className={s ? "text-warn" : "text-soft"}>{s ? `fires ${time(s.from)}, stops ${s.to >= MINUTES ? "after 12h" : time(s.to)}` : "stays quiet"}</span></div>
          <div className="relative mt-1 h-3 overflow-hidden rounded bg-raised" aria-hidden><span className="absolute inset-y-0 bg-bad/20" style={{ left: pct(START), width: pct(m) }} />{x.on.map((o) => <span key={o.from} className="absolute inset-y-0 min-w-0.5 rounded-sm bg-warn" style={{ left: pct(o.from), width: pct(o.to - o.from) }} />)}</div></li>); })}</ul>
      <div className="mt-5"><Note tone={fast || slow ? "border-warn" : "border-good"}>{verdict} The incident and background errors spent {(r.budget * 100).toFixed(1)}% of the month&apos;s budget.{firing.length > 0 && ` Firing at the marked minute: ${firing.join(", ")}.`}</Note></div>
      <p className="mt-3 text-sm text-soft">The shaded part is the incident. Traffic is simulated and assumed steady; the windows and rules are evaluated minute by minute in your browser.</p>
    </div>
  );
}

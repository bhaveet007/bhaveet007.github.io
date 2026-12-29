import { memo, useState, type PointerEvent } from "react";
import type { Sample, Sim } from "./engine.ts";
const SPAN = 60_000;
type Metric = { name: string; hint: string; max: number; unit: string; of: (s: Sample) => number; line?: number };
const METRICS: Metric[] = [
  { name: "Goodput", hint: "users answered within 1 s, per second", max: 200, unit: "/s", of: (s) => s.good * 2 },
  { name: "P99 time to a result", hint: "the line is the 1 s objective", max: 4000, unit: " ms", of: (s) => s.p99, line: 1000 },
  { name: "Error budget left", hint: "99% objective, one hour's allowance", max: 100, unit: "%", of: (s) => Math.max(0, 100 - s.spent * 100) },
];
/** Three charts with one shared time axis and one unit each. Redrawn only when a new half-second sample arrives. */
export const Charts = memo(function Charts({ plain, safe }: { plain: Sim; safe: Sim; count: number }) {
  const [at, setAt] = useState<number | null>(null);
  const end = Math.max(SPAN, plain.samples.at(-1)?.t ?? 0), start = end - SPAN, x = (t: number) => ((t - start) / SPAN) * 100;
  const move = (e: PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setAt(start + Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)) * SPAN); };
  const pick = (s: Sim) => (at === null ? s.samples.at(-1) : s.samples[Math.min(s.samples.length - 1, Math.max(0, Math.round(at / 500) - 1))]);
  const slow = plain.slow && plain.slow.to > start ? { x: Math.max(0, x(plain.slow.from)), to: Math.min(100, x(plain.slow.to)) } : null;
  const shown = pick(plain);
  return (
    <div className="mt-6 border-t border-line pt-5">
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft"><Key dashed label="Protections off" /><Key label="Your settings" /><span><i className="mr-2 inline-block h-3 w-4 rounded-sm bg-warn/25 align-[-1px]" />Recommendations slow</span><span className="tabular-nums">Showing {((shown?.t ?? 0) / 1000).toFixed(1)} s</span></p>
      <div className="mt-3 grid gap-5 lg:grid-cols-3">{METRICS.map((m) => {
        const line = (s: Sim) => s.samples.filter((p) => p.t >= start).map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(2)} ${(100 - (Math.min(m.max, m.of(p)) / m.max) * 100).toFixed(1)}`).join("");
        const value = (s: Sim) => { const p = pick(s); return p ? `${Math.round(m.of(p)).toLocaleString("en-GB")}${m.unit}` : "-"; };
        return (
          <figure key={m.name} className="min-w-0"><figcaption><span className="font-medium">{m.name}</span><span className="block text-[13px] text-soft">{m.hint}</span><span className="mt-1 flex gap-5 text-sm tabular-nums"><span>Off {value(plain)}</span><span className="font-medium">Yours {value(safe)}</span></span></figcaption>
            <div className="mt-2 grid grid-cols-[2.6rem_1fr] gap-x-1.5 text-[12px] tabular-nums text-soft"><span className="flex h-28 flex-col justify-between text-right leading-none"><span>{m.max.toLocaleString("en-GB")}</span><span>{(m.max / 2).toLocaleString("en-GB")}</span><span>0</span></span>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-28 w-full touch-pan-y overflow-visible" onPointerMove={move} onPointerLeave={() => setAt(null)} role="img" aria-label={`${m.name}: ${value(plain)} with protections off, ${value(safe)} with your settings`}>
                <rect width="100" height="100" fill="transparent" />{slow && slow.to > slow.x && <rect x={slow.x} width={slow.to - slow.x} height="100" fill="var(--color-warn)" opacity=".2" />}
                <g fill="none" vectorEffect="non-scaling-stroke">{[0, 50, 100].map((y) => <path key={y} d={`M0 ${y}H100`} stroke="var(--color-line)" vectorEffect="non-scaling-stroke" />)}
                  {m.line && <path d={`M0 ${100 - (m.line / m.max) * 100}H100`} stroke="var(--color-warn)" vectorEffect="non-scaling-stroke" />}
                  <path d={line(plain)} stroke="var(--color-soft)" strokeWidth="2" strokeDasharray="5 3" vectorEffect="non-scaling-stroke" /><path d={line(safe)} stroke="var(--color-money)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  {at !== null && <path d={`M${x(at)} 0V100`} stroke="var(--color-ink)" vectorEffect="non-scaling-stroke" />}</g></svg>
              <span /><span className="mt-1 flex justify-between"><span>{start / 1000} s</span><span>{end / 1000} s</span></span></div></figure>); })}</div>
      <details className="mt-3 text-sm"><summary className="text-soft">Chart values as a table</summary><div className="mt-2 max-h-64 overflow-auto"><table className="w-full text-left tabular-nums"><thead><tr className="text-soft"><th className="pr-3 font-normal">Time</th>{METRICS.map((m) => <th key={m.name} className="pr-3 font-normal">{m.name}, off then yours</th>)}</tr></thead><tbody>{plain.samples.map((p, i) => i % 10 === 9 && p.t >= start && <tr key={p.t}><td>{p.t / 1000} s</td>{METRICS.map((m) => <td key={m.name}>{Math.round(m.of(p))}, {Math.round(m.of(safe.samples[i] ?? p))}{m.unit}</td>)}</tr>)}</tbody></table></div></details>
    </div>
  );
});
const Key = ({ label, dashed }: { label: string; dashed?: boolean }) => <span><svg width="26" height="8" className="mr-2 inline" aria-hidden><path d="M0 4H26" stroke={dashed ? "var(--color-soft)" : "var(--color-money)"} strokeWidth="2.5" strokeDasharray={dashed ? "5 3" : undefined} /></svg>{label}</span>;

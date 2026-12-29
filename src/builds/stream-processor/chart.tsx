"use client";
import { useEffect, useRef, useState } from "react";
import type { State } from "./engine";
import { dots, type Dot } from "./view";

const LOOKS: { look: Dot["look"]; text: string }[] = [
  { look: "counted", text: "Counted in time" }, { look: "corrected", text: "Late, total corrected" }, { look: "late", text: "Too late, set aside" }, { look: "waiting", text: "Not read yet" }, { look: "repeat", text: "Repeat, ignored" },
];
/** Shape carries the state as well as colour. */
function Mark({ look, x, y }: { look: Dot["look"]; x: number; y: number }) {
  if (look === "counted") return <circle cx={x} cy={y} r={4} fill="var(--color-accent)" stroke="var(--color-bg)" />;
  if (look === "corrected") return <path d={`M${x} ${y - 6}l6 6l-6 6l-6 -6z`} fill="var(--color-warn)" stroke="var(--color-bg)" />;
  if (look === "late") return <path d={`M${x - 5} ${y - 5}l10 10m0 -10l-10 10`} stroke="var(--color-bad)" strokeWidth={2.5} />;
  if (look === "waiting") return <circle cx={x} cy={y} r={3.5} fill="none" stroke="var(--color-soft)" strokeWidth={1.5} />;
  return <path d={`M${x - 4} ${y}h8`} stroke="var(--color-soft)" strokeWidth={2} />;
}
const SPAN = 64, H = 400, PAD = { l: 44, r: 10, t: 24, b: 40 };

/** Event time across, arrival time up. Anything above the watermark's path came after the pipeline stopped waiting for it. */
export function TimeChart({ s }: { s: State }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(640), [near, setNear] = useState<Dot | null>(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width))); o.observe(box.current!); return () => o.disconnect(); }, []);
  const hi = Math.max(s.now, SPAN), lo = hi - SPAN, x = (t: number) => PAD.l + ((t - lo) / (SPAN + 2)) * (w - PAD.l - PAD.r), y = (t: number) => H - PAD.b - ((t - lo) / SPAN) * (H - PAD.t - PAD.b);
  const all = dots(s, lo).filter((d) => d.time >= lo), mark = s.seen.line.at(-1)?.mark ?? 0, line = s.seen.line.filter((l) => l.at >= lo && l.mark >= lo);
  const ticks = Array.from({ length: 5 }, (_, i) => Math.ceil(lo / 20) * 20 + i * 20).filter((t) => t <= hi);
  const tumbling = s.config.windows.kind === "tumbling", size = s.config.windows.size;
  const bands = tumbling ? Array.from({ length: 5 }, (_, i) => (Math.floor(lo / size) + i) * size).filter((t) => t < hi) : [];
  const clip = (t: number) => Math.min(Math.max(t, lo), hi + 2), shown = near && all.find((d) => d.id === near.id && d.at === near.at);
  const steps = line.map((l, i) => `${i ? `V${y(l.at)}H${x(l.mark)}` : `M${x(l.mark)} ${y(l.at)}`}`).join("");
  const find = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, far = (d: Dot) => Math.hypot(x(d.time) - px, y(d.at) - py);
    const best = all.reduce<Dot | null>((b, d) => (!b || far(d) < far(b) ? d : b), null);
    setNear(best && far(best) < 24 ? best : null);
  };
  return (
    <figure className="min-w-0">
      <div ref={box} className="overflow-hidden rounded-lg border border-line bg-bg">
        <svg width={w} height={H} className="block max-w-full" role="img" aria-label={`Payments by event time and arrival time. The watermark is at ${mark > 1e8 ? "the end" : `${mark.toFixed(0)} seconds`} and the clock is at ${s.now} seconds.`} onPointerMove={find} onPointerDown={find} onPointerLeave={() => setNear(null)}>
          {bands.map((b) => { const done = s.seen.closed.find((c) => c.start === b), final = done && mark >= b + size + s.config.lateness, x1 = x(clip(b)), x2 = x(clip(b + size)); return (
            <g key={b}><rect x={x1 + 1} width={Math.max(0, x2 - x1 - 2)} y={PAD.t} height={H - PAD.t - PAD.b} fill={done ? "var(--color-panel)" : "var(--color-accent2)"} opacity={done ? 0.9 : 0.12} />
              {x2 - x1 > 52 && <text x={x1 + 6} y={PAD.t + 14} fontSize={12} fill="var(--color-soft)">{final ? "Final" : done ? "Closed" : "Open"}</text>}</g>); })}
          {ticks.map((t) => <g key={t} fontSize={12} fill="var(--color-soft)"><path d={`M${PAD.l} ${y(t)}H${w - PAD.r}`} stroke="var(--color-line)" /><text x={PAD.l - 6} y={y(t) + 4} textAnchor="end">{t}</text><text x={x(t)} y={H - PAD.b + 16} textAnchor="middle">{t}</text></g>)}
          <path d={`M${x(lo)} ${y(lo)}L${x(hi)} ${y(hi)}`} stroke="var(--color-soft)" strokeDasharray="2 5" />
          {s.seen.closed.filter((c) => c.at >= lo && c.end > lo).map((c) => <path key={`${c.start}-${c.end}`} d={`M${x(clip(c.start)) + 1} ${y(c.at)}H${x(clip(c.end)) - 1}`} stroke="var(--color-ink)" strokeWidth={2} opacity={0.75} />)}
          {s.seen.crashes.filter((c) => c >= lo).map((c) => <g key={c}><path d={`M${PAD.l} ${y(c)}H${w - PAD.r}`} stroke="var(--color-bad)" strokeWidth={1.5} strokeDasharray="6 4" /><text x={w - PAD.r - 4} y={y(c) + 15} textAnchor="end" fontSize={12} fill="var(--color-ink)">Crash</text></g>)}
          {all.map((d) => <Mark key={`${d.id}-${d.at}-${d.look}`} look={d.look} x={x(d.time)} y={y(d.at)} />)}
          <path d={steps} fill="none" stroke="var(--color-accent2)" strokeWidth={2.5} strokeLinejoin="round" />
          {mark >= lo && mark <= hi && <><path d={`M${x(mark)} ${PAD.t}V${H - PAD.b}`} stroke="var(--color-accent2)" strokeWidth={1.5} strokeDasharray="4 4" /><text x={x(mark)} y={16} textAnchor="middle" fontSize={12} fill="var(--color-ink)">Watermark {mark.toFixed(0)} s</text></>}
          {shown && <circle cx={x(shown.time)} cy={y(shown.at)} r={9} fill="none" stroke="var(--color-ink)" strokeWidth={1.5} />}
          <text x={w - PAD.r} y={H - 6} textAnchor="end" fontSize={12} fill="var(--color-soft)">When it happened, seconds</text>
          <text x={8} y={16} fontSize={12} fill="var(--color-soft)">Arrived</text>
        </svg>
      </div>
      <p className="mt-2 min-h-12 text-sm" aria-live="off">{shown ? `Card ${shown.key} paid ₹${shown.amount.toLocaleString("en-IN")} at ${shown.time.toFixed(1)} s. It arrived at ${shown.at} s. ${LOOKS.find((l) => l.look === shown.look)!.text}.` : <span className="text-soft">Each mark is a payment. The higher it sits above the dotted line, the later it arrived. Point at one for details.</span>}</p>
      <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">{LOOKS.map((l) => <li key={l.look} className="flex items-center gap-2"><svg width={14} height={14} aria-hidden><Mark look={l.look} x={7} y={7} /></svg>{l.text}</li>)}
        <li className="flex items-center gap-2"><svg width={18} height={14} aria-hidden><path d="M0 10H9V4H18" fill="none" stroke="var(--color-accent2)" strokeWidth={2.5} /></svg>Watermark over time</li><li className="flex items-center gap-2"><svg width={18} height={14} aria-hidden><path d="M0 7H18" stroke="var(--color-ink)" strokeWidth={2} /></svg>Window first closed</li></ul>
    </figure>
  );
}

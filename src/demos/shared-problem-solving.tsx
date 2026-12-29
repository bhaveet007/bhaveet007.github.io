"use client";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useClock } from "@/components/ui";
export const Frame = ({ title, foot, children }: { title: string; foot: string; children: ReactNode }) => (
  <div className="panel space-y-5 p-4 sm:p-6"><h2 className="text-xl font-semibold">{title}</h2>{children}<p className="border-t border-line pt-4 text-sm text-soft">{foot}</p></div>
);
/** Moves through a recorded run of an algorithm. It only plays when asked, so nothing moves by surprise. */
export function Stepper({ step, last, ms = 700, onStep }: { step: number; last: number; ms?: number; onStep: (n: number) => void }) {
  const [on, setOn] = useState(false), playing = on && step < last;
  const ref = useClock<HTMLDivElement>(playing, ms, () => onStep(Math.min(last, step + 1)));
  return (
    <div ref={ref} className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-main" onClick={() => { if (step >= last) onStep(0); setOn(!playing); }}>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{playing ? "Pause" : "Play"}</button>
      <button type="button" className="btn" aria-label="One step back" disabled={step <= 0} onClick={() => { setOn(false); onStep(step - 1); }}><ChevronLeft size={16} aria-hidden /></button>
      <button type="button" className="btn" aria-label="One step forward" disabled={step >= last} onClick={() => { setOn(false); onStep(step + 1); }}><ChevronRight size={16} aria-hidden /></button>
      <button type="button" className="btn" aria-label="Back to the first step" onClick={() => { setOn(false); onStep(0); }}><RotateCcw size={16} aria-hidden /></button>
      <label className="flex min-w-40 flex-1 items-center gap-3 text-sm"><span className="whitespace-nowrap tabular-nums text-soft">Step {step + 1} of {last + 1}</span><input type="range" className="h-8 min-w-0 flex-1 accent-accent" min={0} max={last} value={step} onChange={(e) => { setOn(false); onStep(+e.target.value); }} /></label>
    </div>
  );
}
/** One labelled horizontal bar, its width rounded so the server and the browser agree on the last digit. The number is always written out, so length and colour are never the only cue. */
export const Bar = ({ label, value, max, text, tone = "bg-accent" }: { label: ReactNode; value: number; max: number; text?: string; tone?: string }) => (
  <div className="text-sm"><div className="flex justify-between gap-3"><span>{label}</span><span className="text-right tabular-nums text-soft">{text ?? value.toLocaleString("en-GB")}</span></div><div className="mt-1 h-2.5 rounded bg-raised"><div className={`h-full rounded ${tone}`} style={{ width: `${max ? +Math.max(value ? 0.6 : 0, (100 * value) / max).toFixed(2) : 0}%` }} /></div></div>
);
export const Field = ({ label, value, max, onChange }: { label: string; value: string; max: number; onChange: (v: string) => void }) => (
  <label className="block min-w-0 text-sm"><span className="text-soft">{label}</span><input className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-bg px-3 font-mono text-base text-ink" value={value} maxLength={max} spellCheck={false} autoComplete="off" onChange={(e) => onChange(e.target.value)} /></label>
);
